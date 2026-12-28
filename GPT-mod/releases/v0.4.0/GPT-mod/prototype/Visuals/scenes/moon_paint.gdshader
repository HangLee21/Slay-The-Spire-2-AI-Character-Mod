shader_type canvas_item;
render_mode unshaded;
// Clocks come only from the combat actor, never from the system or global TIME.
uniform float beat=0.0;
uniform float side_room=0.0;
varying vec2 plate;
varying vec4 tint;
varying flat float pass_id;

void vertex(){
    plate=VERTEX;
    tint=COLOR;
    pass_id=floor((UV.x+.12)/2.);
    UV.x-=pass_id*2.;
}
float pulp(vec2 p) {
    vec3 r=fract(p.xyx*vec3(.123,.0765,.1378));
    r+=dot(r,r.yzx+12.124);
    return fract((r.x+r.z)*r.y);
}
float band(float a,float b,float c,float d,float t){
    return smoothstep(a,b,t)*(1.-smoothstep(c,d,t));
}
vec3 bluehour(vec3 c, vec2 uv) {
    float y=uv.y;
    float l=dot(c,vec3(.24,.59,.17));
    vec3 cool=vec3(.048,.083,.16)+vec3(.30,.42,.60)*pow(max(l,.0),1.9);
    cool*=.77+.22*smoothstep(.0,.68,y);
    cool+=c*vec3(.106,.081,.143);
    vec2 q=plate-vec2(488.,196.);
    float r=length(q);
    float lit=exp(-r*.006);
    float spread=band(.02,.33,1.45,1.94,beat);
    cool+=vec3(.24,.37,.41)*lit*spread;
    float moon=1.-smoothstep(88.0,90.0,r);
    vec3 pearl=vec3(.54,.67,.74)+c*vec3(.52,.38,.28);
    pearl+=vec3(.06,.04,.02)*smoothstep(-80.,75.,q.y);
    cool=mix(cool,pearl,moon*.93);
    cool+=vec3(.18,.17,.11)*exp(-abs(r-89.)*.43);
    float stripe=sin(uv.y*317.+sin(uv.y*76.+beat*3.)*5.+beat*2.8);
    float echo=exp(-abs(q.x+17.*stripe)*.0077)*smoothstep(.678,.74,y);
    cool+=vec3(.32,.44,.53)*echo*(.54+.46*stripe);
    return cool;
}
vec4 eye_shade(vec4 base,vec2 uv) {
    vec2 pos=uv*vec2(1536.,1024.);
    float warm=band(.51,.93,1.11,1.57,beat);
    float b=exp(-length((pos-vec2(185.,1000.))*vec2(.0024,.0046)));
    base.rgb+=vec3(.105,.051,.011)*b*warm;
    base.rgb*=vec3(.963,.995,1.021);
    // Curves on the orbital plate. A shadowed eyelid occludes the iris; no squash of the face.
    vec2 v=pos-vec2(419.,741.);
    if(dot(v,v)<18100.){
        float x=.887*v.x-.462*v.y;
        float y=.462*v.x+.887*v.y;
        float gate=band(.797,.934,1.012,1.206,beat);
        float k=(x+55.)/148.;
        float arc=sin(3.14159265*clamp(k,0.,1.));
        float edge=mix(-27.,27.5,gate)*arc+x*.022;
        vec3 eyelid=mix(vec3(.56,.408,.54),vec3(.947,.816,.83),clamp(.65-y*.017,0.,1.));
        float feather=smoothstep(-58.,-42.,x)*(1.-smoothstep(66.,94.,x));
        float cover=smoothstep(-32.,-22.,y)*(1.-smoothstep(29.,36.,y));
        float fade=feather*cover*smoothstep(.015,.39,gate);
        eyelid+=vec3(.056,.052,.054)*arc*sin(k*3.14159+y*.104);
        eyelid+=.14*(base.rgb-vec3(.83,.74,.79));
        base.rgb=mix(base.rgb,eyelid,fade*(1.-smoothstep(edge-1.,edge+3.,y)));
        base.rgb=mix(base.rgb,vec3(.19,.092,.2),smoothstep(.0,.3,gate)*feather*(1.-smoothstep(3.*arc,7.*arc+1.,abs(y-edge))));
        base.rgb+=vec3(.57,.38,.16)*exp(-.054*dot(v-vec2(-8.,-1.),v-vec2(-8.,-1.)))*(1.-gate);
    }
    return base;
}
void fragment(){
    vec2 p=UV;
    float grain=pulp(floor(vec2(plate.x*.24+plate.y*.14,plate.y*.88)));
    // On a short or ultra-wide canvas the painting may end inside the
    // visible playfield. Feather into the room before its first or last texel.
    float edge=min(band(.044,.138,.737,.846,SCREEN_UV.y),band(-4.,66.,532.,601.,plate.y));
    if(side_room>0.01){
        float flank=abs(plate.x-640.);
        float padding=min(128.,side_room*.71);
        edge*=1.-smoothstep(639.9-padding,640.+min(side_room,14.),flank);
    }
    vec4 c=COLOR;
    if(pass_id==1.||pass_id==3.){
        float wave=smoothstep(.682,.772,p.y);
        p.x+=.0034*wave*sin(p.y*188.+beat*3.7+sin(p.y*86.)*4.);
        p.y+=wave*.0046*sin(223.*p.y+beat*3.+p.x*14.+grain*.4);
        c=texture(TEXTURE,p);
        if(pass_id==1.)c.rgb=bluehour(c.rgb,UV);
        else {
            float morning=smoothstep(.23,1.,beat);
            vec2 solar=plate-vec2(643.,367.-morning*103.);
            float r=length(solar);
            float glow=exp(-.0061*r);
            c.rgb=mix(c.rgb*vec3(.48,.59,.78),c.rgb,.28+.72*morning);
            c.rgb+=vec3(.26,.15,.035)*glow;
            c.rgb=mix(c.rgb,vec3(1.0,.998,.83),1.-smoothstep(47.0,49.5,r));
            c.rgb+=vec3(.07,.055,.028)*exp(-abs(r-52.)*.31);
            c.rgb+=vec3(.1,.082,.05)*wave*exp(-.014*abs(solar.x))*(.5+.5*sin(224.*p.y+p.x*7.+4.*beat));
        }
        c*=tint;
    }
    else if(pass_id==2.)c=eye_shade(texture(TEXTURE,p),p)*tint;
    else if(pass_id==4.){
        float glow=band(.15,.55,1.0,1.58,beat);
        float burn=exp(-abs(1.-p.x)*11.);
        c.rgb+=vec3(.42,.18,.065)*burn*(glow+.1);
        c.rgb+=vec3(.076,.048,.01)*glow*(1.-smoothstep(.0,.18,abs(p.x-(beat-.2)*1.25)));
    }
    else if(pass_id==5.||pass_id==9.){
        float speed=pass_id==5.?1.57:.73;
        // Crossfade two offset travel fields. The pigment flows through the ballistic
        // stream and across the rolling surface, instead of being stuck to a ribbon.
        vec2 q=vec2(p.x-beat*speed,p.y);
        float u=fract(q.x);
        vec2 tp=vec2(u,q.y);
        float mip=pass_id==5.?1.44:2.22;
        vec3 a=textureLod(TEXTURE,tp,mip).rgb;
        vec3 b=textureLod(TEXTURE,vec2(fract(q.x+.5),tp.y),mip).rgb;
        vec3 mixed=mix(b,a,band(.0,.28,.74,1.,u));
        float pearl=smoothstep(.78,.968,mixed.g);
        c=vec4(mixed*vec3(.83,1.02,1.044)+vec3(.014,.083,.076),1.)*tint;
        c.rgb+=pearl*vec3(.19,.118,.075);
        if(pass_id==9.){
            c.rgb=c.rgb*vec3(.923,.766,.856)+vec3(.108,.04,.094);
            c.rgb=mix(c.rgb,vec3(.86,.817,.88),.076+pearl*.29);
        }
        else c.rgb=c.rgb*vec3(.96,.917,.918)+vec3(.049,.028,.058);
    }
    else if(pass_id==10.){
        c.a*=1.-smoothstep(319.,443.+6.*sin(plate.x*.028),plate.y);
    }
    else if(pass_id==6.){
        c.rgb*=vec3(.945,1.,1.02);
        float t=beat*6.-.018*plate.x-.026*plate.y;
        c.rgb+=max(.0,sin(t))*.062*smoothstep(.66,.96,c.r);
        c.a*=smoothstep(.04,.21,c.a);
    }
    else if(pass_id==7.){
        c.a*=1.-smoothstep(461.,502.+2.*sin(plate.x*.25),plate.y);
    }
    else if(pass_id==8.){
        float x=sin(beat*5.+plate.y*.5)+.46*sin(beat*7.7+plate.y*1.54);
        c=texture(TEXTURE,p+vec2(.014*x,0.))*tint;
        c.a*=.5+.42*sin(plate.y*.97+x);
    }
    c.rgb*=.979+.021*(grain+pulp(floor(plate*1.19)));
    c.a*=edge;
    COLOR=c;
}
