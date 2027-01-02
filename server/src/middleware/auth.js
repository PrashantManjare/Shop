import jwt from "jsonwebtoken";
import {env} from "../config/env.js";
import {User} from "../models/index.js";
import {hash} from "../utils/core.js";
export async function authenticate(req,res,next){try{const token=req.cookies?.jm_access||req.headers.authorization?.replace(/^Bearer /i,"");if(!token)return res.status(401).json({error:{code:"UNAUTHENTICATED",message:"Please sign in."}});const claims=jwt.verify(token,env.JWT_ACCESS_SECRET,{issuer:"jamadar-motors",audience:"jamadar-api"});const user=await User.findById(claims.sub).select("_id name email role customerId isActive");if(!user||!user.isActive)return res.status(401).json({error:{code:"SESSION_INVALID",message:"Session is no longer active."}});req.user=user;next()}catch(e){next(Object.assign(new Error(e.name==="TokenExpiredError"?"Session expired.":"Invalid session."),{status:401,code:"SESSION_INVALID"}))}}
export const authorizeRoles=(...roles)=>(req,res,next)=>roles.includes(req.user?.role)?next():res.status(403).json({error:{code:"FORBIDDEN",message:"Access denied."}});
export const requireAdmin=authorizeRoles("ADMIN");
export const requirePublic=authorizeRoles("PUBLIC");
export const requireOwnership=(owner)=>(req,res,next)=>String(owner(req))===String(req.user?.customerId)?next():res.status(404).json({error:{code:"NOT_FOUND",message:"Record not found."}});
export const validateRequest=(schema,where="body")=>(req,res,next)=>{const result=schema.safeParse(req[where]);if(!result.success)return res.status(400).json({error:{code:"VALIDATION_ERROR",message:"Please check the submitted fields.",details:result.error.issues.map(i=>({path:i.path.join("."),message:i.message}))}});req[where]=result.data;next()};
export const requireSameOrigin=(req,res,next)=>{if(!["GET","HEAD","OPTIONS"].includes(req.method)){const origin=req.get("origin");if(origin&&origin!==env.CLIENT_ORIGIN)return res.status(403).json({error:{code:"ORIGIN_REJECTED",message:"Request origin is not allowed."}})}next()};
export const readRefresh=(token)=>hash(token);
