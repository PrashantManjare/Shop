import {createContext,useContext,useEffect,useState} from "react";
import {api} from "../services/api.js";
import {useQueryClient} from "@tanstack/react-query";
const AuthContext=createContext(null);
export function AuthProvider({children}){const [user,setUser]=useState(null),[ready,setReady]=useState(false),queryClient=useQueryClient();useEffect(()=>{let active=true;api.get("/auth/me").then(r=>active&&setUser(r.data.data.user)).catch(()=>{}).finally(()=>active&&setReady(true));return()=>{active=false}},[]);async function signIn(credentials){const r=await api.post("/auth/login",credentials);setUser(r.data.data.user);await queryClient.invalidateQueries();return r.data.data}async function register(input){const r=await api.post("/auth/register",input);setUser(r.data.data.user);return r.data.data}async function signOut(){try{await api.post("/auth/logout")}finally{setUser(null);queryClient.clear()}}return <AuthContext.Provider value={{user,ready,signIn,register,signOut}}>{children}</AuthContext.Provider>}
export const useAuth=()=>useContext(AuthContext);
