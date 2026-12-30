shader_type canvas_item;
render_mode unshaded;

// Local coordinates of the two painted eyes. One iris under a moving lid.
// Eyeliner, brows, cheek curls and highlights stay in the skull frame.
varying vec4 tint;
uniform vec2 lids = vec2(0.);
uniform vec2 look = vec2(0.);
uniform float flush = 0.;
uniform float smile = 0.;
void vertex() { tint = COLOR; }

// x, y of upper/lower border in ten-pixel columns. The opaque stroke of the
// lash has its own envelope so that dark tips never linger above a closed eye.
const vec2 SMALL[18] = {
    vec2(742.,751.),vec2(734.,756.),vec2(717.,761.),vec2(713.,765.),
    vec2(715.,766.),vec2(702.,768.),vec2(702.,775.),vec2(700.,778.),
    vec2(699.,780.),vec2(699.,782.),vec2(698.,780.),vec2(700.,779.),
    vec2(703.,776.),vec2(707.,773.),vec2(713.,771.),vec2(720.,770.),
    vec2(731.,767.),vec2(745.,755.)
};
const vec2 LARGE[22] = {
    vec2(660.,695.),vec2(645.,697.),vec2(627.,701.),vec2(627.,702.),
    vec2(623.,702.),vec2(612.,701.),vec2(612.,698.),vec2(610.,696.),
    vec2(606.,695.),vec2(604.,693.),vec2(593.,691.),vec2(584.,689.),
    vec2(600.,689.),vec2(601.,684.),vec2(597.,681.),vec2(592.,677.),
    vec2(584.,669.),vec2(593.,657.),vec2(600.,628.),vec2(597.,616.),
    vec2(592.,605.),vec2(588.,592.)
};
vec2 boundary(float x, bool far) {
    float u=clamp((x-(far?290.:540.))*.1,0.,far?16.999:20.999);
    int k=int(u);
    return far ? mix(SMALL[k],SMALL[k+1],fract(u)) : mix(LARGE[k],LARGE[k+1],fract(u));
}
float band(float a,float b,float s,float x) {
    return smoothstep(a-s,a+s,x)*(1.-smoothstep(b-s,b+s,x));
}
vec3 amber(vec2 p,vec3 col,vec3 iris,float aa,bool far) {
    vec2 e=boundary(p.x,far);
    float j=far?454.-p.x:p.x-545.;
    float w=far?112.:158.;
    float u=clamp(j/w,0.,1.);
    float dome=4.*u*(1.-u);
    float top = far?mix(747.,753.,u)-35.*dome:mix(681.,620.,u)-19.*dome;
    float low = far?mix(755.,756.,u)+22.*dome:mix(701.,646.,u)+14.*dome;
    float a = band(0.,w,5.,j)*band(top+3.,low-2.,6.,p.y);
    col = mix(col,iris,a);
    float blink=far?lids.x:lids.y;
    if(blink>.001) {
        float ext=max(j-w,0.);
        float corner=smoothstep(w-10.,w+31.,j);
        float lift=smoothstep(.08,.74,abs(lids.x-lids.y));
        float stop=far?mix(756.,751.,u)+mix(13.,-14.,lift)*dome:mix(700.,660.,u)+mix(14.,-18.,lift)*dome;
        float stroke=mix(top-4.,stop,blink)-ext*(.32+.009*ext);
        float floor_y=mix(low,stop,blink*blink);
        float mask=band(-2.,w+(far?49.:44.),6.,j)*band(e.x-10.,e.y+6.,9.,p.y);
        float lid=max(1.-smoothstep(stroke-aa,stroke+aa,p.y),smoothstep(floor_y-aa,floor_y+aa,p.y));
        vec3 skin=far?vec3(.982,.69,.64):vec3(.987,.734,.685);
        skin-=vec3(.113,.18,.16)*smoothstep(.44,1.,u);
        skin-=vec3(.125,.193,.148)*exp(-.06*abs(p.y-stroke));
        skin+=vec3(.049,.063,.05)*dome*exp(-.085*abs(p.y-stroke+16.));
        skin-=vec3(.052,.117,.096)*dome*exp(-.27*abs(p.y-stroke+23.));
        float bang = far?smoothstep(94.,118.,j+.55*(p.y-733.)):smoothstep(151.,198.,j-.18*(p.y-636.));
        skin=mix(skin,far?vec3(.563,.238,.241):vec3(.798,.378,.278),bang*.95);
        float strength=smoothstep(.001,.18,blink);
        col=mix(col,skin,mask*max(corner,lid)*strength);
        float brush=mix(1.3,6.4,smoothstep(.0,.73,u));
        float lash=band(-brush,brush,aa,p.y-stroke)*band(.0,w+27.,9.,j);
        float tip=j-w+11.;
        lash=max(lash,band(.0,24.,5.,tip)*band(-2.7,2.7,aa,p.y-stroke+.67*tip));
        col=mix(col,vec3(.25,.092,.13),lash*strength);
    }
    return col;
}
void fragment() {
    vec2 p=UV/TEXTURE_PIXEL_SIZE;
    float aa=max(1.35,.61*fwidth(p.y));
    vec2 mouth=p-vec2(557.,873.);
    float curl=smoothstep(14.,47.,abs(mouth.x))*(1.-smoothstep(49.,81.,abs(mouth.x)));
    p.y+=6.*curl*smile*(1.-smoothstep(.0,47.,abs(mouth.y)));
    vec4 base=texture(TEXTURE,p*TEXTURE_PIXEL_SIZE);
    if(p.y>560. && p.y<814. && p.x>278. && p.x<765.) {
        if (p.x<473. || p.x>525.) {
            bool far=p.x<488.;
            vec2 shift = (far?vec2(-16.,6.):vec2(-9.,4.)) + look*(far?vec2(9.,4.):vec2(13.,6.));
            vec3 iris=texture(TEXTURE,(p-shift)*TEXTURE_PIXEL_SIZE).rgb;
            base.rgb=amber(p,base.rgb,iris,aa,far);
        }
    }
    float pink=1.-smoothstep(.0,1.,length((p-vec2(646.,740.))/vec2(96.,58.)));
    pink+=1.-smoothstep(.0,1.,length((p-vec2(426.,807.))/vec2(47.,29.)));
    base.rgb+=vec3(.049,-.155,-.09)*flush*pink;
    COLOR=base*tint;
}
