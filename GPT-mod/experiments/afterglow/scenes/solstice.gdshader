shader_type canvas_item;
render_mode unshaded;
// Atlas panels share this drawing canvas with the untextured pen.
// UV is local to the panel after the material selector is stripped.
uniform float clock_sec = 0.0;
uniform float side_room = 0.0;
uniform vec2 sun_pos = vec2(800.0,200.0);
uniform float cleave = -1.0;
varying vec2 pos;
varying flat float plate;
void vertex(){
    pos = VERTEX;
    plate = floor((UV.x + 0.125)*0.5);
    UV.x -= 2.0*plate;
}
float hash(vec2 p){
    vec3 a = fract(p.xxy*vec3(.137,.081,.095));
    a += dot(a,a.zxy+21.28);
    return fract((a.x+a.z)*a.y);
}
float veil(float a, float b, float c, float d, float x){
    return smoothstep(a,b,x)*(1.0-smoothstep(c,d,x));
}
void fragment(){
    float grain = hash(floor(pos*1.3));
    float edge = min(veil(.044,.14,.73,.842,SCREEN_UV.y),veil(-4.,66.,520.,600.,pos.y));
    if(side_room>0.01){
        edge *= 1.-smoothstep(639.-min(side_room*.77,166.),640.+min(side_room,9.),abs(pos.x-640.));
    }
    vec4 c=COLOR;
    if(plate==1.){
        vec2 d = pos-sun_pos;
        float r=length(d);
        float spread=clock_sec*3680.0+134.0;
        float border=length(d*vec2(.77,1.36))+sin(d.x*.034+d.y*.072)*6.0+grain*3.;
        c.a *= (1.0-smoothstep(spread-118.,spread+95.,border));
        c.rgb *= vec3(.93,.90,1.02);
        float warm=exp(-r*.0044);
        float open=veil(.025,.173,.213,.656,cleave);
        c.rgb+=vec3(.46,.252,.046)*warm*(.84+.55*open);
        // Wisps in the sky take the light along a single diagonal.
        float ray=exp(-.019*abs(dot(d,vec2(.273,.962))));
        c.rgb+=vec3(.34,.195,.091)*ray*open;
    }
    else if(plate==2.||plate==3.){
        // Cut through the oil disc, then separate the two rigid semicircles.
        vec2 g=UV*1254.0-vec2(316.5,340.);
        float across=dot(g,vec2(.273,.962));
        across+=sin(g.x*.09)*1.7+.84*sin(g.x*.235)+.7*grain;
        float m=across*(plate==2.?1.:-1.);
        c.a*=smoothstep(-1.85,1.1,m);
        if(cleave>.35){
            // A warm chalky edge crumbles away behind the rays. Pigment noise
            // is locked to the paint, so neither a freeze nor a pause flickers.
            float travel=clamp((cleave-.35)/.95,.0,1.);
            float dust=hash(floor(g*vec2(.15,.27)));
            float front=travel*320.-31.+dust*17.+sin(g.x*.076+g.y*.12)*7.+sin(g.x*.041)*11.;
            c.rgb+=vec3(.4,.24,.265)*exp(-abs(m-front)*.037);
            c.a*=smoothstep(front-8.,front+10.,m);
        }
        c.rgb+=vec3(.22,.20,.29)*exp(-abs(m)*.071)*veil(.0,.066,.29,.81,cleave);
    }
    else if(plate==4. || plate==5.){
        c.rgb*=plate==4.?vec3(1.17,1.068,1.12):vec3(1.02,1.15,1.19);
        c.a*=smoothstep(.005,.126,c.a);
    }
    else if(plate==6.){
        c.a*=smoothstep(.01,.11,c.a);
        c.rgb+=vec3(.17,.063,.013)*exp(-length(pos-sun_pos)*.005);
    }
    c.rgb *= .984+.027*grain;
    c.a *= edge;
    COLOR=c;
}
