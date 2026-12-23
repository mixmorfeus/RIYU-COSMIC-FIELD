// Derived from the original RIYU Audio Field's fullscreen WebGL quad.
// Replaces the procedural Burst/Quantum/Ripple/Aurora shader with data-driven density.
export const vertex='attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
export const fragment=`precision mediump float;
uniform vec2 res; uniform sampler2D density; uniform float gain; uniform float active;
void main(){
 vec2 uv=gl_FragCoord.xy/res;
 float side=min(res.x,res.y);
 vec2 p=(gl_FragCoord.xy-res*.5)/side+.5;
 vec3 bg=vec3(.027,.047,.061);
 if(p.x<0.||p.x>1.||p.y<0.||p.y>1.){gl_FragColor=vec4(bg,1.);return;}
 float v=texture2D(density,p).r;
 float a=pow(clamp(v,0.,1.),gain)*active;
 vec3 cold=vec3(.16,.42,.67),hot=vec3(.92,.97,1.);
 vec3 c=bg+mix(cold,hot,pow(a,2.4))*a;
 gl_FragColor=vec4(clamp(c,0.,1.),1.);
}`;
export class FieldRenderer {
 constructor(canvas){
  this.canvas=canvas;const gl=this.gl=canvas.getContext('webgl',{alpha:false,antialias:false,preserveDrawingBuffer:true});
  if(!gl)throw new Error('WebGL unavailable');
  const compile=(type,source)=>{const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s;};
  const p=this.program=gl.createProgram();gl.attachShader(p,compile(gl.VERTEX_SHADER,vertex));gl.attachShader(p,compile(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
  gl.useProgram(p);const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  const pos=gl.getAttribLocation(p,'p');gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
  this.u=Object.fromEntries(['res','density','gain','active'].map(k=>[k,gl.getUniformLocation(p,k)]));
  this.texture=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.texture);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  this.update(new Uint8Array(256*256),256);this.draw(1,false);
 }
 update(pixels,size){const gl=this.gl;gl.bindTexture(gl.TEXTURE_2D,this.texture);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,size,size,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,pixels);}
 draw(gain=1,active=true){const gl=this.gl,c=this.canvas;const d=Math.min(devicePixelRatio||1,2),w=Math.max(1,Math.min(1920,Math.round(c.clientWidth*d))),h=Math.max(1,Math.min(1440,Math.round(c.clientHeight*d)));if(c.width!==w||c.height!==h){c.width=w;c.height=h;}gl.viewport(0,0,w,h);gl.useProgram(this.program);gl.uniform2f(this.u.res,w,h);gl.uniform1i(this.u.density,0);gl.uniform1f(this.u.gain,gain);gl.uniform1f(this.u.active,active?1:0);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);}
}
