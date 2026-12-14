
var fs = `
    precision highp float;

    varying vec2 vTextureCoord;
    uniform vec4 outputFrame;
    uniform vec4 uM;
    uniform vec2 uT;

    uniform int   uCount;
    uniform vec4  uColor;
    uniform float uOuter, uFirstOuter, uStroke;
    uniform bool  uDrawConnectors, uSkipFirst;
    uniform vec2  uCenters[128];

    float sdRing(vec2 p, vec2 c, float r, float w){
        return abs(length(p - c) - r) - 0.5*w;
    }

    float sdSegment(vec2 p, vec2 a, vec2 b, float w){
        vec2 pa=p-a, ba=b-a;
        float h=clamp(dot(pa,ba)/dot(ba,ba),0.0,1.0);
        return length(pa - ba*h) - 0.5*w;
    }

    float distAt(vec2 wp){
        float dmin = 1e9;
        for (int i=0;i<128;i++){
            if (i>=uCount) break;
            vec2 c0 = uCenters[i];
            float r0 = i == 0 ? uFirstOuter : uOuter;
            if (i > 0 || !uSkipFirst) dmin = min(dmin, sdRing(wp, c0, r0, uStroke));
            if (uDrawConnectors && i<uCount-1){
            vec2 v = uCenters[i+1] - c0;
            float L = length(v);
            if (L > (r0 + uOuter + 0.5*uStroke)) {
                vec2 dir = v / L;
                vec2 a0 = c0 + dir * r0;
                vec2 b0 = uCenters[i+1] - dir * uOuter;
                dmin = min(dmin, sdSegment(wp, a0, b0, uStroke));
            }
            }
        }
        return dmin;
    }

    void main(){
        vec2 screenPx = outputFrame.xy + vTextureCoord * outputFrame.zw;

        float a=uM.x,b=uM.y,c=uM.z,d=uM.w;
        vec2  s = screenPx - uT;
        float det = a*d - b*c;
        vec2 worldPos = vec2(( d*s.x - c*s.y)/det, (-b*s.x + a*s.y)/det);

        float d0 = distAt(worldPos);

        vec2 dx = vec2(d, -b) / det;
        vec2 dy = vec2(-c,  a) / det;

        #ifdef GL_OES_standard_derivatives
        #extension GL_OES_standard_derivatives : enable
        float w = fwidth(d0);
        #else
        float ddx = 0.5*(distAt(worldPos + dx) - distAt(worldPos - dx));
        float ddy = 0.5*(distAt(worldPos + dy) - distAt(worldPos - dy));
        float w = length(vec2(ddx, ddy)) + 1e-6;
        #endif

        float alpha = 1.0 - smoothstep(0.0, w, d0);
        if (alpha <= 0.0) discard;

        float A = uColor.a * alpha;
        gl_FragColor = vec4(uColor.rgb * A, A);
    }
`;
var ReticuleFilter = class extends PIXI.Filter {
  constructor() {
    super(void 0, fs, {
      uCount: 0,
      uColor: new Float32Array([1, 1, 1, 1]),
      uOuter: 12,
      uFirstOuter: 12,
      uStroke: 2,
      uDrawConnectors: true,
      uSkipFirst: false,
      uCenters: new Float32Array(128 * 2),
      uM: new Float32Array([1, 1, 1, 1]),
      uT: new Float32Array([1, 1])
    });
  }
  apply(fm, input, output, clear) {
    const u = this.uniforms;
    const wt = canvas?.stage?.worldTransform;
    if (!wt) return;
    u.uM[0] = wt.a;
    u.uM[1] = wt.b;
    u.uM[2] = wt.c;
    u.uM[3] = wt.d;
    u.uT[0] = wt.tx;
    u.uT[1] = wt.ty;
    super.apply(fm, input, output, clear);
  }
};
export {
  ReticuleFilter
};
