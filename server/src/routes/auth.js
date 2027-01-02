import {Router} from "express";
import bcrypt from "bcryptjs";
import {randomInt} from "node:crypto";
import jwt from "jsonwebtoken";
import {z} from "zod";
import {env} from "../config/env.js";
import {User,Customer,RefreshToken,PasswordResetToken,LoginOtpChallenge,AuditLog} from "../models/index.js";
import {authenticate,readRefresh,requireSameOrigin,validateRequest} from "../middleware/auth.js";
import {authLimiter,otpLimiter} from "../middleware/rateLimit.js";
import {newToken,publicUser} from "../utils/core.js";
import {sendPasswordResetEmail,sendLoginOtpEmail} from "../services/mailer.js";
const router=Router();
const cookieBase={httpOnly:true,secure:env.COOKIE_SECURE==="true",sameSite:env.COOKIE_SAME_SITE,path:"/api/v1"};
const accessCookie=(res,value)=>res.cookie("jm_access",value,{...cookieBase,maxAge:900000});
const refreshCookie=(res,value)=>res.cookie("jm_refresh",value,{...cookieBase,maxAge:30*86400000});
const clear=(res)=>{res.clearCookie("jm_access",cookieBase);res.clearCookie("jm_refresh",cookieBase)};
const accessFor=(user)=>jwt.sign({role:user.role},env.JWT_ACCESS_SECRET,{subject:String(user._id),issuer:"jamadar-motors",audience:"jamadar-api",expiresIn:"15m"});
const registerSchema=z.object({name:z.string().trim().min(2).max(120),email:z.email().max(254),phone:z.string().trim().max(30).optional().default(""),password:z.string().min(10).max(128)}).strict();
const loginSchema=z.object({email:z.email(),password:z.string().min(1).max(128),role:z.enum(["PUBLIC","ADMIN"]).optional()}).strict();
const loginOtpSchema=z.object({challengeId:z.string().min(40).max(128),code:z.string().regex(/^\d{6}$/)}).strict();
const resendOtpSchema=z.object({challengeId:z.string().min(40).max(128)}).strict();
async function issueSession(res,user){user.lastLogin=new Date();await user.save();const raw=newToken();await RefreshToken.create({userId:user._id,tokenHash:readRefresh(raw),expiresAt:new Date(Date.now()+30*86400000)});accessCookie(res,accessFor(user));refreshCookie(res,raw);return {user:publicUser(user),redirect:user.role==="ADMIN"?"/admin/dashboard":"/products"};}
const validOtp=(challengeId,code)=>readRefresh(challengeId+":"+code);

router.post("/register",requireSameOrigin,authLimiter,validateRequest(registerSchema),async(req,res)=>{const {name,email,phone,password}=req.body;const passwordHash=await bcrypt.hash(password,12);const session=await User.startSession();let user;try{await session.withTransaction(async()=>{const customer=(await Customer.create([{name,email:email.toLowerCase(),phone}],{session}))[0];user=(await User.create([{name,email:email.toLowerCase(),phone,passwordHash,role:"PUBLIC",customerId:customer._id}],{session}))[0];customer.userId=user._id;await customer.save({session})})}finally{await session.endSession()}const raw=newToken();await RefreshToken.create({userId:user._id,tokenHash:readRefresh(raw),expiresAt:new Date(Date.now()+30*86400000)});accessCookie(res,accessFor(user));refreshCookie(res,raw);res.status(201).json({data:{user:publicUser(user)}})});
router.post("/login",requireSameOrigin,authLimiter,validateRequest(loginSchema),async(req,res)=>{
  const user=await User.findOne({email:req.body.email.toLowerCase()}).select("+passwordHash");
  if(!user||!user.isActive||(req.body.role&&req.body.role!==user.role)||!await bcrypt.compare(req.body.password,user.passwordHash))return res.status(401).json({error:{code:"INVALID_CREDENTIALS",message:"Email or password is incorrect."}});
  if(user.role==="ADMIN")return res.json({data:await issueSession(res,user)});
  clear(res);
  await LoginOtpChallenge.deleteMany({userId:user._id,usedAt:null});
  const challengeId=newToken(),code=String(randomInt(100000,1000000)),now=new Date();
  const challenge=await LoginOtpChallenge.create({userId:user._id,challengeHash:readRefresh(challengeId),codeHash:validOtp(challengeId,code),attempts:0,lastSentAt:now,expiresAt:new Date(now.getTime()+10*60*1000)});
  try{const delivery=await sendLoginOtpEmail({to:user.email,name:user.name,code});if(delivery.previewCode)req.log?.warn({loginOtp:delivery.previewCode},"Development sign-in verification code");}
  catch(error){await LoginOtpChallenge.deleteOne({_id:challenge._id});req.log?.error({err:error,userId:String(user._id)},"Sign-in verification email failed");return res.status(503).json({error:{code:"OTP_DELIVERY_FAILED",message:"Unable to send your verification code. Check the Resend sender settings and try again."}});}
  res.json({data:{requiresOtp:true,challengeId,expiresInSeconds:600}});
});
router.post("/login/verify-otp",requireSameOrigin,otpLimiter,validateRequest(loginOtpSchema),async(req,res)=>{
  const now=new Date(),challenge=await LoginOtpChallenge.findOne({challengeHash:readRefresh(req.body.challengeId),usedAt:null,expiresAt:{$gt:now}});
  if(!challenge)return res.status(400).json({error:{code:"OTP_INVALID",message:"This sign-in code is invalid or expired. Start sign-in again."}});
  if(challenge.attempts>=5)return res.status(429).json({error:{code:"OTP_ATTEMPTS_EXCEEDED",message:"Too many incorrect codes. Request a new sign-in code."}});
  if(challenge.codeHash!==validOtp(req.body.challengeId,req.body.code)){
    const updated=await LoginOtpChallenge.updateOne({_id:challenge._id,usedAt:null,attempts:challenge.attempts},{$inc:{attempts:1}});
    if(!updated.modifiedCount)return res.status(400).json({error:{code:"OTP_INVALID",message:"This sign-in code is no longer valid. Request a new code."}});
    if(challenge.attempts+1>=5)return res.status(429).json({error:{code:"OTP_ATTEMPTS_EXCEEDED",message:"Too many incorrect codes. Request a new sign-in code."}});
    return res.status(400).json({error:{code:"OTP_INCORRECT",message:"That verification code is incorrect."}});
  }
  const consumed=await LoginOtpChallenge.findOneAndUpdate({_id:challenge._id,usedAt:null,attempts:challenge.attempts,expiresAt:{$gt:now}},{$set:{usedAt:now}},{returnDocument:"after"});
  if(!consumed)return res.status(400).json({error:{code:"OTP_INVALID",message:"This sign-in code is no longer valid. Start sign-in again."}});
  const user=await User.findById(challenge.userId);
  if(!user?.isActive)return res.status(401).json({error:{code:"ACCOUNT_UNAVAILABLE",message:"This account is unavailable."}});
  res.json({data:await issueSession(res,user)});
});
router.post("/login/resend-otp",requireSameOrigin,otpLimiter,validateRequest(resendOtpSchema),async(req,res)=>{
  const challenge=await LoginOtpChallenge.findOne({challengeHash:readRefresh(req.body.challengeId),usedAt:null,expiresAt:{$gt:new Date()}});
  if(!challenge)return res.status(400).json({error:{code:"OTP_INVALID",message:"This sign-in request is invalid or expired. Start sign-in again."}});
  if(Date.now()-challenge.lastSentAt.getTime()<30000)return res.status(429).json({error:{code:"OTP_RESEND_WAIT",message:"Wait a little before requesting another code."}});
  const user=await User.findById(challenge.userId);
  if(!user?.isActive)return res.status(401).json({error:{code:"ACCOUNT_UNAVAILABLE",message:"This account is unavailable."}});
  const code=String(randomInt(100000,1000000)),now=new Date();
  try{const delivery=await sendLoginOtpEmail({to:user.email,name:user.name,code});if(delivery.previewCode)req.log?.warn({loginOtp:delivery.previewCode},"Development sign-in verification code");}
  catch(error){req.log?.error({err:error,userId:String(user._id)},"Sign-in verification email failed");return res.status(503).json({error:{code:"OTP_DELIVERY_FAILED",message:"Unable to send your verification code. Check the Resend sender settings and try again."}});}
  const updated=await LoginOtpChallenge.updateOne({_id:challenge._id,usedAt:null,expiresAt:{$gt:now}},{$set:{codeHash:validOtp(req.body.challengeId,code),attempts:0,lastSentAt:now,expiresAt:new Date(now.getTime()+10*60*1000)}});
  if(!updated.modifiedCount)return res.status(400).json({error:{code:"OTP_INVALID",message:"This sign-in request is no longer valid. Start sign-in again."}});
  res.json({data:{message:"A new verification code was sent."}});
});router.post("/refresh",requireSameOrigin,authLimiter,async(req,res)=>{const raw=req.cookies?.jm_refresh;if(!raw)return res.status(401).json({error:{code:"SESSION_INVALID",message:"Please sign in again."}});const token=await RefreshToken.findOne({tokenHash:readRefresh(raw),revokedAt:null,expiresAt:{$gt:new Date()}});if(!token){clear(res);return res.status(401).json({error:{code:"SESSION_INVALID",message:"Please sign in again."}})}const user=await User.findById(token.userId);if(!user?.isActive){clear(res);return res.status(401).json({error:{code:"SESSION_INVALID",message:"Account is unavailable."}})}const next=newToken();const rotated=await RefreshToken.updateOne({_id:token._id,revokedAt:null},{$set:{revokedAt:new Date(),replacedBy:readRefresh(next)}});if(!rotated.modifiedCount){clear(res);return res.status(401).json({error:{code:"SESSION_REPLAYED",message:"This session was already rotated. Please sign in again."}})}await RefreshToken.create({userId:user._id,tokenHash:readRefresh(next),expiresAt:new Date(Date.now()+30*86400000)});accessCookie(res,accessFor(user));refreshCookie(res,next);res.json({data:{user:publicUser(user)}})});
router.post("/logout",requireSameOrigin,async(req,res)=>{const raw=req.cookies?.jm_refresh;if(raw)await RefreshToken.updateOne({tokenHash:readRefresh(raw),revokedAt:null},{$set:{revokedAt:new Date()}});clear(res);res.status(204).end()});
router.get("/me",authenticate,async(req,res)=>res.json({data:{user:publicUser(req.user)}}));
router.post("/change-password",requireSameOrigin,authenticate,validateRequest(z.object({currentPassword:z.string().min(1),newPassword:z.string().min(10).max(128)}).strict()),async(req,res)=>{const user=await User.findById(req.user._id).select("+passwordHash");if(!await bcrypt.compare(req.body.currentPassword,user.passwordHash))return res.status(400).json({error:{code:"PASSWORD_INVALID",message:"Current password is incorrect."}});user.passwordHash=await bcrypt.hash(req.body.newPassword,12);await user.save();await RefreshToken.updateMany({userId:user._id,revokedAt:null},{$set:{revokedAt:new Date()}});clear(res);res.status(204).end()});
router.post("/forgot-password",requireSameOrigin,authLimiter,validateRequest(z.object({email:z.email().max(254)}).strict()),async(req,res)=>{const user=await User.findOne({email:req.body.email.toLowerCase(),isActive:true}).select("_id name email").lean();if(user){await PasswordResetToken.deleteMany({userId:user._id,usedAt:null});const raw=newToken(),url=new URL("/reset-password",env.PUBLIC_APP_URL);url.searchParams.set("token",raw);const token=await PasswordResetToken.create({userId:user._id,tokenHash:readRefresh(raw),expiresAt:new Date(Date.now()+30*60*1000)});try{const result=await sendPasswordResetEmail({to:user.email,name:user.name,url:url.toString()});if(result.previewUrl)req.log?.warn({resetUrl:result.previewUrl},"Development password-reset link")}catch(error){await PasswordResetToken.deleteOne({_id:token._id});req.log?.error({err:error,userId:String(user._id)},"Password recovery email failed")}}res.status(202).json({data:{message:"If an active account matches that email, password reset instructions will be sent."}})});
router.post("/reset-password",requireSameOrigin,authLimiter,validateRequest(z.object({token:z.string().min(40).max(128),newPassword:z.string().min(10).max(128)}).strict()),async(req,res)=>{const session=await User.startSession();let changed=false;try{await session.withTransaction(async()=>{const reset=await PasswordResetToken.findOne({tokenHash:readRefresh(req.body.token),usedAt:null,expiresAt:{$gt:new Date()}}).session(session);if(!reset)throw Object.assign(new Error("This password-reset link is invalid or has expired."),{status:400,code:"RESET_INVALID"});const used=await PasswordResetToken.updateOne({_id:reset._id,usedAt:null},{$set:{usedAt:new Date()}},{session});if(!used.modifiedCount)throw Object.assign(new Error("This password-reset link has already been used."),{status:400,code:"RESET_INVALID"});const user=await User.findOneAndUpdate({_id:reset.userId,isActive:true},{$set:{passwordHash:await bcrypt.hash(req.body.newPassword,12)}},{session,returnDocument:"after"});if(!user)throw Object.assign(new Error("This account is unavailable."),{status:400,code:"RESET_INVALID"});await RefreshToken.updateMany({userId:user._id,revokedAt:null},{$set:{revokedAt:new Date()}},{session});await AuditLog.create([{actorId:user._id,action:"PASSWORD_RESET",resource:"User",resourceId:String(user._id)}],{session});changed=true})}finally{await session.endSession()}if(!changed)throw new Error("Password was not changed.");clear(res);res.json({data:{message:"Your password has been reset. Sign in with the new password."}})});
export default router;

