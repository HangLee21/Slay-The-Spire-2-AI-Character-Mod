shader_type canvas_item;
render_mode unshaded;
// All time uniforms are driven by the owner's animation clock.
uniform float age = 0.0;
uniform float answer_gold = 0.0;
uniform float answer_jade = 0.0;
varying flat float mode;
varying vec2 local;
void vertex(){
    local=VERTEX;
    mode=floor((UV.x+.125)*.5);
    UV.x-=mode*2.;
}
void fragment(){
    vec4 c=COLOR;
    float reply=answer_gold+answer_jade;
    if(mode==1.0){
        // Soft silhouette at the foot of the rampart.
        float rim = smoothstep(.59,.97,c.r);
        c.rgb+=vec3(.18,.17,.09)*rim*max(.0,sin(age*2.-local.x*.018))*reply;
        c.a*=1.-smoothstep(-16.,-1.6,local.y);
    }
    else if(mode==2.0){
        // Lit opening. Keep the glow inside the arched frame.
        vec2 p=UV*1254.-vec2(346.,272.);
        float r=length(p);
        float pulse=.052+.024*sin(age*2.1)+.31*reply;
        c.rgb+=vec3(1.,.69,.43)*exp(-r*.012)*pulse;
        c.rgb+=vec3(.95,.74,.48)*exp(-abs(p.x)*.048)*smoothstep(133.,187.,p.y)
             *(1.-smoothstep(247.,258.,p.y))*(.096+.084*sin(p.y*.61+age*3.6));
        c.a*=1.-smoothstep(-17.,-2.,local.y);
    }
    else if(mode==3.0){
        // Back light travels continuously along the spine, never over the face.
        float t=age*2.55+.026*local.y+.054*local.x;
        c.rgb=mix(c.rgb,vec3(.65,.845,1.),.19);
        c.rgb+=vec3(.071,.104,.146)*max(0.,sin(t));
        c.a*=smoothstep(.009,.162,c.a);
    }
    else if(mode==4.0){
        vec2 p=UV*vec2(1536.,1024.);
        vec2 eye=p-vec2(412.,746.);
        float fall=exp(-length(eye)*.034);
        c.rgb+=vec3(.13,.081,.089)*fall*(.75+.19*sin(age*1.71));
        c.rgb+=fall*(vec3(.87,.51,.28)*answer_gold+vec3(.18,.62,.92)*answer_jade);
        c.a*=smoothstep(.007,.12,c.a);
    }
    else if(mode==5.0){
        // Only the saturated cyan fissures of the thin ice shimmer.
        float crack=smoothstep(.12,.27,c.b-c.r)*smoothstep(.41,.78,c.g);
        float glow=.5+.5*sin(length(local-vec2(18.,-5.))*.107-3.2*age);
        c.rgb+=vec3(.17,.33,.37)*crack*(glow+answer_jade);
        c.a*=1.-smoothstep(.5,9.,local.y);
    }
    else if(mode==6.0){
        float page=smoothstep(.72,.95,c.g);
        c.rgb+=page*(vec3(.29,.14,.058)*answer_gold+vec3(.08,.175,.21)*answer_jade);
    }
    COLOR=c;
}
