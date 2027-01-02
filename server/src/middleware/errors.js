export function notFound(req,res){res.status(404).json({error:{code:"NOT_FOUND",message:"Route not found."}})}
export function errorHandler(error,req,res,next){const status=Number(error.status||error.statusCode)||500;if(status>=500)req.log?.error({err:error},"request failed");if(error.code===11000)return res.status(409).json({error:{code:"DUPLICATE",message:"A record with this value already exists."}});if(error.name==="CastError")return res.status(400).json({error:{code:"INVALID_ID",message:"A supplied record identifier is invalid."}});if(error.name==="ValidationError")return res.status(400).json({error:{code:"VALIDATION_ERROR",message:"Data validation failed."}});return res.status(status).json({error:{code:error.code||"REQUEST_FAILED",message:status>=500&&process.env.NODE_ENV!=="test"?"An unexpected error occurred.":error.message||"Request failed."}})}
export const fail=(status,code,message)=>Object.assign(new Error(message),{status,code});


