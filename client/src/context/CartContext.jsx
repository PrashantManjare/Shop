import {createContext,useContext,useState} from "react";
const CartContext=createContext(null);
export function CartProvider({children}){const [items,setItems]=useState([]);function add(product,quantity=1){setItems(old=>{const item=old.find(x=>x.product.id===product.id);return item?old.map(x=>x.product.id===product.id?{...x,quantity:x.quantity+quantity}:{...x}):[...old,{product,quantity}]})}function setQuantity(id,quantity){setItems(old=>old.map(x=>x.product.id===id?{...x,quantity}:x).filter(x=>x.quantity>0))}function remove(id){setItems(old=>old.filter(x=>x.product.id!==id))}function clear(){setItems([])}return <CartContext.Provider value={{items,add,setQuantity,remove,clear}}>{children}</CartContext.Provider>}
export const useCart=()=>useContext(CartContext);
