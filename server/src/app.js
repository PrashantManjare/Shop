import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import helmet from "helmet";
import compression from "compression";
import path from "node:path";
import {fileURLToPath} from "node:url";
import cookieParser from "cookie-parser";
import pino from "pino";
import pinoHttp from "pino-http";
import {rateLimit} from "express-rate-limit";
import swaggerUi from "swagger-ui-express";
import {env} from "./config/env.js";
import authRoutes from "./routes/auth.js";
import publicRoutes from "./routes/public.js";
import customerRoutes from "./routes/customer.js";
import adminRoutes from "./routes/admin.js";
import {errorHandler,notFound} from "./middleware/errors.js";
import {requireSameOrigin} from "./middleware/auth.js";
const logger=pino({level:env.LOG_LEVEL,redact:["req.headers.authorization","req.headers.cookie","res.headers.set-cookie","password","passwordHash"]});
const spec={openapi:"3.0.3",info:{title:"Jamadar Motors API",version:"1.0.0",description:"Inventory, GST billing and public catalog API."},servers:[{url:"/api/v1"}],components:{securitySchemes:{cookieAuth:{type:"apiKey",in:"cookie",name:"jm_access"}}},paths:{"/public/products":{get:{summary:"Browse published catalog products",responses:{200:{description:"Allowlisted catalog response"}}}},"/auth/register":{post:{summary:"Register a PUBLIC customer account",responses:{201:{description:"Account created"},400:{description:"Invalid input"}}}},"/auth/login":{post:{summary:"Sign in an ADMIN or PUBLIC user",responses:{200:{description:"Signed in"},401:{description:"Invalid credentials"}}}},"/customer/quotations":{post:{security:[{cookieAuth:[]}],summary:"Request a quotation (no stock reservation)",responses:{201:{description:"Quotation request created"}}}},"/admin/sales":{post:{security:[{cookieAuth:[]}],summary:"Finalize GST sale with atomic stock deduction",responses:{201:{description:"Sale created"},409:{description:"Insufficient stock"}}}},"/admin/purchases":{post:{security:[{cookieAuth:[]}],summary:"Receive purchase and increase stock",responses:{201:{description:"Purchase received"}}}}}};
export function createApp(){const app=express();app.disable("x-powered-by");app.set("trust proxy",env.NODE_ENV==="production"?1:false);app.use(helmet({crossOriginResourcePolicy:{policy:"cross-origin"}}));app.use(cors({origin:env.CLIENT_ORIGIN,credentials:true,methods:["GET","POST","PATCH","DELETE","OPTIONS"],allowedHeaders:["Content-Type","Idempotency-Key"]}));app.use(compression());app.use((req,res,next)=>express.json({limit:/^\/api\/v1\/admin\/backup\/(?:preview|restore)$/.test(req.path)?"20mb":"1mb"})(req,res,next));app.use(cookieParser());app.use(pinoHttp({logger}));app.use(rateLimit({windowMs:60000,limit:180,standardHeaders:"draft-8",legacyHeaders:false}));app.use("/uploads",express.static(path.resolve(env.UPLOAD_DIR),{dotfiles:"deny",index:false,maxAge:env.NODE_ENV==="production"?"1d":0,immutable:env.NODE_ENV==="production",setHeaders(res){res.setHeader("X-Content-Type-Options","nosniff")}}));app.get("/health",(req,res)=>res.json({status:"ok",database:mongoose.connection.readyState===1?"connected":"disconnected"}));app.get("/api-docs.json",(req,res)=>res.json(spec));app.use("/api-docs",swaggerUi.serve,swaggerUi.setup(spec,{customSiteTitle:"Jamadar Motors API"}));app.use("/api/v1",requireSameOrigin);app.use("/api/v1/auth",authRoutes);app.use("/api/v1/public",publicRoutes);app.use("/api/v1/customer",customerRoutes);app.use("/api/v1/admin",adminRoutes);if(env.NODE_ENV==="production"){const clientDist=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../../client/dist");app.use(express.static(clientDist,{index:false,maxAge:"1h"}));app.use((req,res,next)=>{if(req.method!=="GET"||req.path.startsWith("/api/")||req.path.startsWith("/uploads/"))return next();res.sendFile(path.join(clientDist,"index.html"),error=>error&&next(error))})}app.use(notFound);app.use(errorHandler);return app}
export async function start(){await mongoose.connect(env.MONGODB_URI,{maxPoolSize:20,minPoolSize:2,serverSelectionTimeoutMS:10000});const app=createApp();return app.listen(env.PORT,()=>logger.info({port:env.PORT},"Jamadar Motors API listening"))}
if(process.argv[1]&&new URL(import.meta.url).pathname.toLowerCase().endsWith(process.argv[1].replaceAll("\\","/").toLowerCase().split("/").at(-1)))start().catch(e=>{logger.fatal({err:e},"startup failed");process.exit(1)});

