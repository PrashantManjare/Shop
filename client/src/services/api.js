import axios from "axios";
export const api=axios.create({baseURL:import.meta.env.VITE_API_URL||"/api/v1",withCredentials:true,headers:{"Content-Type":"application/json"}});
let refreshing;
api.interceptors.response.use(r=>r,async(error)=>{const req=error.config;if(error.response?.status!==401||req?._retried||req?.url?.includes("/auth/"))throw error;req._retried=true;refreshing ||= api.post("/auth/refresh").finally(()=>{refreshing=null});try{await refreshing;return api(req)}catch{throw error}});
export const dataOf=(promise)=>promise.then(r=>r.data.data);
export const errorText=(e)=>e?.response?.data?.error?.message||e?.message||"Request failed";
