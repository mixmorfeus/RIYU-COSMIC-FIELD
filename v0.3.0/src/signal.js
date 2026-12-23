// Signal mathematics. No source-specific geometry, pseudorandom values or hidden oscillators.
export const FFT_SIZES=[64,128,256,512,1024,2048,4096,8192,16384,32768];
export function windowSize(length,requested=32768){
  return FFT_SIZES.filter(n=>n<=length && n<=requested).at(-1)||0;
}
export function statistics(samples){
  if(!samples.length)return {mean:0,rms:0,peak:0,acRms:0};
  let sum=0,sq=0,peak=0;
  for(const x of samples){
    if(!Number.isFinite(x))throw new Error('Invalid sample');
    sum+=x;sq+=x*x;peak=Math.max(peak,Math.abs(x));
  }
  const mean=sum/samples.length;
  let variance=0;
  for(const x of samples)variance+=(x-mean)**2;
  return {mean,rms:Math.sqrt(sq/samples.length),peak,acRms:Math.sqrt(variance/samples.length)};
}
// Radix-2 FFT, complex coefficients, Hann window and coherent-gain correction.
// The actual number of measured samples determines resolution; no zero padding.
export function spectrum(samples,sampleRate,requested=32768){
  const n=windowSize(samples.length,requested);
  if(!n||!Number.isFinite(sampleRate)||sampleRate<=0)return null;
  const re=new Float64Array(n),im=new Float64Array(n),start=samples.length-n;
  let mean=0,weight=0;
  for(let i=0;i<n;i++)mean+=samples[start+i];mean/=n;
  for(let i=0;i<n;i++){const w=.5-.5*Math.cos(2*Math.PI*i/(n-1));re[i]=(samples[start+i]-mean)*w;weight+=w;}
  for(let i=1,j=0;i<n;i++){
    let bit=n>>1;for(;j&bit;bit>>=1)j^=bit;j^=bit;
    if(i<j){const t=re[i];re[i]=re[j];re[j]=t;}
  }
  for(let len=2;len<=n;len*=2){
    const ang=-2*Math.PI/len,cr=Math.cos(ang),ci=Math.sin(ang);
    for(let i=0;i<n;i+=len){
      let wr=1,wi=0;
      for(let j=0;j<len/2;j++){
        const a=i+j,b=a+len/2,ur=re[b]*wr-im[b]*wi,ui=re[b]*wi+im[b]*wr;
        re[b]=re[a]-ur;im[b]=im[a]-ui;re[a]+=ur;im[a]+=ui;
        const t=wr*cr-wi*ci;wi=wr*ci+wi*cr;wr=t;
      }
    }
  }
  const amplitude=new Float64Array(n/2+1),phase=new Float64Array(n/2+1);
  let peakBin=1;
  for(let i=0;i<amplitude.length;i++){
    amplitude[i]=Math.hypot(re[i],im[i])*(i===0||i===n/2?1:2)/weight;
    phase[i]=Math.atan2(im[i],re[i]);
    if(i>0&&amplitude[i]>amplitude[peakBin])peakBin=i;
  }
  if(amplitude[peakBin]===0)peakBin=0;
  return {n,amplitude,phase,binHz:sampleRate/n,peakHz:peakBin*sampleRate/n,nyquist:sampleRate/2};
}
// Delay embedding: x(t), x(t-lag). A 2D histogram is built only from measured samples.
// Display normalization is explicit and does not change the stored samples or FFT.
export function embedding(samples,lag=1,size=256,scale=0){
  if(!Number.isInteger(size)||size<16||size>512)throw new Error('Invalid grid');
  lag=Math.max(1,Math.floor(lag));const s=statistics(samples);
  const extent=scale>0?scale:Math.max(s.acRms*4,1e-20);
  const grid=new Uint32Array(size*size);
  let clipped=0,max=0,count=0;
  if(s.acRms===0)return {grid,size,max:0,count:0,clipped:0,extent,stats:s,lag};
  for(let i=lag;i<samples.length;i++){
    const x=(samples[i]-s.mean)/extent,y=(samples[i-lag]-s.mean)/extent;
    if(Math.abs(x)>1||Math.abs(y)>1){clipped++;continue;}
    const ix=Math.min(size-1,Math.floor((x+1)*.5*size)),iy=Math.min(size-1,Math.floor((y+1)*.5*size));
    const k=iy*size+ix;grid[k]++;max=Math.max(max,grid[k]);count++;
  }
  return {grid,size,max,count,clipped,extent,stats:s,lag};
}
export function densityPixels(field){
  const p=new Uint8Array(field.grid.length);
  if(!field.max)return p;
  for(let i=0;i<p.length;i++)p[i]=Math.round(255*Math.log1p(field.grid[i])/Math.log1p(field.max));
  return p;
}
export function spectralDb(x,reference=1){return 20*Math.log10(Math.max(1e-20,x/Math.max(1e-20,reference)));}

// Pearson correlation between the exact delayed pairs, independent of display contrast.
export function lagCorrelation(samples,lag){
 const n=samples.length-lag;if(n<2)return null;let x=0,y=0;
 for(let i=lag;i<samples.length;i++){x+=samples[i];y+=samples[i-lag];}x/=n;y/=n;
 let xy=0,xx=0,yy=0;for(let i=lag;i<samples.length;i++){const a=samples[i]-x,b=samples[i-lag]-y;xy+=a*b;xx+=a*a;yy+=b*b;}return xx&&yy?xy/Math.sqrt(xx*yy):null;
}
export function contrastGamma(value){return 2**(1-3*value/40);}
