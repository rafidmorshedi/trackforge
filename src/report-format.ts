export const texNum=(n:number,sig=6)=>{
 if(!Number.isFinite(n))return '\\text{not finite}';
 if(n===0)return '0';
 const abs=Math.abs(n);
 if(abs>=1e6||abs<.001){const [mantissa,exponent]=n.toExponential(sig-1).split('e');return Number(mantissa)+'\\times 10^{'+Number(exponent)+'}'}
 const [whole,fraction]=Number(n.toPrecision(sig)).toString().split('.');return whole.replace(/\B(?=(\d{3})+(?!\d))/g,'\\,')+(fraction?'.'+fraction:'');
};
export const texUnit=(u:string):string=>({
 'mm/N':'\\mathrm{mm/N}','N/mm²':'\\mathrm{N/mm^2}','1/mm':'\\mathrm{mm^{-1}}','kN':'\\mathrm{kN}','kN·m':'\\mathrm{kN\\,m}','mm':'\\mathrm{mm}','MPa':'\\mathrm{MPa}','kPa':'\\mathrm{kPa}','m':'\\mathrm{m}','axles':'\\text{axle passages}','damage':'','equiv. cycles':'\\text{equiv. cycles}'
}[u]??'\\mathrm{'+u.replace(/[^a-zA-Z0-9/]/g,'')+'}');
