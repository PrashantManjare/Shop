import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import {env} from "../src/config/env.js";
import {User,RefreshToken,PasswordResetToken,AuditLog} from "../src/models/index.js";

const oldEmail=String(process.env.ADMIN_OLD_EMAIL||"").trim().toLowerCase();
const name=String(process.env.ADMIN_NAME||"").trim();
const email=String(process.env.ADMIN_EMAIL||"").trim().toLowerCase();
const password=String(process.env.ADMIN_PASSWORD||"");
if(!oldEmail||!name||!/^\S+@\S+\.\S+$/.test(email)||password.length<12||password.length>128){
  throw new Error("Set ADMIN_OLD_EMAIL, ADMIN_NAME, a valid ADMIN_EMAIL, and an ADMIN_PASSWORD of 12-128 characters.");
}

try{
  await mongoose.connect(env.MONGODB_URI);
  const session=await mongoose.startSession();
  try{
    await session.withTransaction(async()=>{
      const current=await User.findOne({email:oldEmail,role:"ADMIN",isActive:true}).session(session);
      if(!current)throw new Error("The active Admin account to replace was not found.");
      if(email!==oldEmail&&await User.exists({email}).session(session))throw new Error("The new email already belongs to another account.");
      const oldId=current._id;
      current.name=name;
      current.email=email;
      current.passwordHash=await bcrypt.hash(password,12);
      current.emailVerified=true;
      current.lastLogin=null;
      await current.save({session});
      await RefreshToken.updateMany({userId:oldId,revokedAt:null},{$set:{revokedAt:new Date()}},{session});
      await PasswordResetToken.updateMany({userId:oldId,usedAt:null},{$set:{usedAt:new Date()}},{session});
      await AuditLog.create([{actorId:oldId,action:"ADMIN_ACCOUNT_CREDENTIALS_REPLACED",resource:"User",resourceId:String(oldId),details:{emailChanged:oldEmail!==email,sessionsRevoked:true}}],{session});
    });
    console.log("Admin credentials replaced. The old email can no longer sign in; all previous sessions were revoked.");
  }finally{await session.endSession()}
}finally{await mongoose.disconnect()}
