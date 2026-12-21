import {obtenerDashboard} from '../services/dashboard.service.js';
export const resumen=async(req,res,next)=>{
    try{res.setHeader('Cache-Control','private, no-store');res.json({success:true,data:await obtenerDashboard(req.query)});}
    catch(e){next(e);}
};
