import {rateLimit} from "express-rate-limit";
export const authLimiter=rateLimit({windowMs:900000,limit:12,standardHeaders:"draft-8",legacyHeaders:false,message:{error:{code:"RATE_LIMITED",message:"Too many authentication attempts."}}});
export const otpLimiter=rateLimit({windowMs:900000,limit:10,standardHeaders:"draft-8",legacyHeaders:false,message:{error:{code:"RATE_LIMITED",message:"Too many email verification attempts."}}});
export const inquiryLimiter=rateLimit({windowMs:900000,limit:8,standardHeaders:"draft-8",legacyHeaders:false});

