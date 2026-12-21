// Fechas de calendario; no se convierten los DATETIME almacenados en MySQL a UTC.
export const error=(mensaje,statusCode=400)=>Object.assign(new Error(mensaje),{statusCode});
const diaMs=86400000;
const dia=(s)=>{
    if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s)||Number(s.slice(0,4))<1000||Number(s.slice(0,4))>9998)
        throw error('Fecha inválida. Usa AAAA-MM-DD');
    const t=Date.parse(s+'T00:00:00Z');
    if(!Number.isFinite(t)||new Date(t).toISOString().slice(0,10)!==s)throw error('Fecha inválida: '+s);
    return t;
};
const formato=t=>new Date(t).toISOString().slice(0,10);
export const rango=(query,hoy)=>{
    const ahora=dia(hoy), q=query??{};
    if(Object.keys(q).some(k=>!['desde','hasta','umbral_stock'].includes(k)))throw error('Filtro no permitido');
    if((q.desde!==undefined)!==(q.hasta!==undefined))throw error('Envía desde y hasta juntos');
    const desde=q.desde??formato(ahora-29*diaMs),hasta=q.hasta??hoy;
    const inicio=dia(desde),fin=dia(hasta);
    if(fin<inicio||fin-inicio>365*diaMs)throw error('El periodo debe incluir entre 1 y 366 días');
    const u=q.umbral_stock??'5';
    if(typeof u!=='string'||!/^\d{1,4}$/.test(u)||Number(u)>1000)throw error('umbral_stock debe ser un entero entre 0 y 1000');
    return {desde,hasta,hasta_exclusiva:formato(fin+diaMs),dias:1+(fin-inicio)/diaMs,umbral_stock:Number(u)};
};
export const contar=v=>{
    const n=Number(v);
    if(!Number.isSafeInteger(n)||n<0)throw error('Contador de dashboard fuera de rango',500);
    return n;
};
export const importes=(s)=>{
    const m=/^(-?)(\d+)\.(\d{2})$/.exec(String(s));
    if(!m)throw error('Importe de dashboard inválido',500);
    return (m[1]? -1n:1n)*(BigInt(m[2])*100n+BigInt(m[3]));
};
const baseDia=(fecha)=>({fecha,ventas:0,bruto:'0.00',reembolsado:'0.00',neto:'0.00'});
export const completarSerie=(periodo,filas)=>{
    const map=new Map(filas.map(x=>[x.fecha,{...x,ventas:contar(x.ventas)}]));
    const inicio=dia(periodo.desde);
    return Array.from({length:periodo.dias},(_,i)=>{
        const fecha=formato(inicio+i*diaMs);
        return map.get(fecha)??baseDia(fecha);
    });
};
export const completarOrigenes=filas=>['pos','pedido','apartado'].map(origen=>{
    const f=filas.find(x=>x.origen===origen);
    return f?{...f,ventas:contar(f.ventas)}:{origen,ventas:0,bruto:'0.00',reembolsado:'0.00',neto:'0.00'};
});
export const reconciliar=(ventas,metodos)=>{
    const bruto=metodos.reduce((n,m)=>n+importes(m.bruto),0n);
    const reembolsos=metodos.reduce((n,m)=>n+importes(m.reembolsado),0n);
    const neto=metodos.reduce((n,m)=>n+importes(m.neto),0n);
    return {pagos_coinciden:bruto===importes(ventas.bruto)&&reembolsos===importes(ventas.reembolsado)&&neto===importes(ventas.neto)};
};
