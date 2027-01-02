import crypto from "node:crypto";
import mongoose from "mongoose";
export const toPaise=(v)=>Math.round(Number(v||0)*100);
export const rupees=(p)=>Number(p||0)/100;
export const hash=(v)=>crypto.createHash("sha256").update(v).digest("hex");
export const newToken=()=>crypto.randomBytes(48).toString("base64url");
const regexSpecial=".*+?^$"+"{}()|[]\\";
export const escapeRegex=(v)=>[...String(v)].map(c=>regexSpecial.includes(c)?"\\"+c:c).join("");
export const validId=(v)=>mongoose.isValidObjectId(v);
export const publicProduct=(p)=>({id:String(p._id),name:p.name,sku:p.sku,partNumber:p.partNumber,category:p.categoryName,brand:p.brand,vehicle:p.vehicle,sizeType:p.sizeType,description:p.publicDescription,images:p.images,showPrice:p.showPrice,sellingPrice:p.showPrice?rupees(p.sellingPricePaise):null,gstRate:p.gstRate,availability:p.currentStock<=0?"OUT_OF_STOCK":p.currentStock<=p.minimumStock?"LOW_STOCK":"IN_STOCK",isFeatured:p.isFeatured});
export const customerSale=(s)=>{const netPaid=Math.max(0,s.paidPaise-(s.refundedPaise||0)),effectiveTotal=Math.max(0,s.totalPaise-(s.returnedPaise||0));return {id:String(s._id),invoiceNumber:s.invoiceNumber,saleDate:s.saleDate,customerName:s.customerName,items:s.items.map(i=>({name:i.name,sku:i.sku,hsnCode:i.hsnCode,quantity:i.quantity,unitPrice:rupees(i.unitPricePaise),gstRate:i.gstRate,discount:rupees(i.discountPaise)})),taxable:rupees(Math.max(0,s.taxablePaise-(s.returnedTaxablePaise||0))),gst:rupees(Math.max(0,s.gstPaise-(s.returnedGstPaise||0))),cgst:rupees(Math.max(0,s.cgstPaise-(s.returnedCgstPaise||0))),sgst:rupees(Math.max(0,s.sgstPaise-(s.returnedSgstPaise||0))),igst:rupees(Math.max(0,s.igstPaise-(s.returnedIgstPaise||0))),total:rupees(s.totalPaise),effectiveTotal:rupees(effectiveTotal),returned:rupees(s.returnedPaise||0),paid:rupees(netPaid),refunded:rupees(s.refundedPaise||0),balance:rupees(Math.max(0,effectiveTotal-netPaid)),refundDue:rupees(Math.max(0,netPaid-effectiveTotal)),paymentStatus:s.paymentStatus,status:s.status||"ACTIVE"}}
export const publicUser=(u)=>({id:String(u._id),name:u.name,email:u.email,phone:u.phone,role:u.role,customerId:u.customerId?String(u.customerId):null});


