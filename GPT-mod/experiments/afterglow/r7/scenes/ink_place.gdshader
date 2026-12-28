shader_type canvas_item;
render_mode unshaded;
// All time uniforms are driven by the owner's animation clock.
uniform float age = 0.0;
uniform float answer_gold = 0.0;
uniform float answer_jade = 0.0;
varying flat float mode;
varying vec2 local;
varying vec4 vertebra;
void vertex(){
    local=VERTEX;
    vertebra=COLOR;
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
        c.a*=1.-smoothstep(-5.5,2.,local.y);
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
        c.rgb=mix(c.rgb,vec3(.78,.81,1.),.072);
        c.rgb+=vec3(.055,.062,.077)*max(0.,sin(t));
        c.a*=smoothstep(.009,.162,c.a);
    }
    else if(mode==8.0){
        // Neutral dry strokes catch the same warm key as the white gown.
        float u=(UV.x*1254.-24.)/1174.;
        float y=1067.+185.*pow(max(.543-u,0.),2.12)+98.*pow(max(u-.527,0.),2.1);
        float v=(UV.y*1254.-y)/50.;
        float grain=clamp((c.g/max(vertebra.g,.05)-.72)*3.,.0,1.);
        float fiber=v*19.+sin(u*13.-age*1.7)+sin(v*4.+u*7.)*.64;
        float bristle=.5+.28*sin(fiber)+.22*sin(fiber*2.57+u*14.);
        float shed=smoothstep(.21,.71,bristle*.48+grain*.52);
        c.rgb=mix(c.rgb,vertebra.rgb,.42)+vec3(.23,.11,.052)*shed;
        c.a*=mix(.28,1.,shed)*(1.-smoothstep(.29,.91,abs(v)))*smoothstep(.003,.087,c.a);
    }
    else if(mode==9.0){
        // A single loaded brush leaves a dark root and lifts to pearl.
        float s=UV.x;
        float y=UV.y+.06*sin(12.*s+3.*UV.y);
        float edge=smoothstep(.0,.22,y)*(1.-smoothstep(.57,1.,y));
        float grain=.54+.18*sin(y*15.+s*6.)+.13*sin(y*26.-s*7.);
        vec3 wash=mix(vec3(.395,.455,.64),vec3(1.,.99,.969),smoothstep(.1,.87,s+grain*.48-.28*y));
        c=vec4(wash,edge*(.43+grain)*smoothstep(.0,.21,s))*vertebra;
    }
    else if(mode==7.0){
        // A wet stroke with a split, dry edge. The ink coordinates move with
        // the spine; the noise field does not swim as the dragon turns.
        float s=UV.x;
        float v=UV.y*2.-1.;
        float d=v+.073*sin(s*68.+1.2*sin(s*18.))+.037*cos(s*119.+v*3.);
        float fiber=d*18.+1.5*sin(s*31.+d*4.)+.63*cos(s*65.-v);
        float paper=.5+.26*sin(fiber)+.18*cos(fiber*1.49+s*45.)+.06*sin(d*16.+s*448.);
        float wash=.5+.35*sin(23.*s+2.9*d-age*1.18)+.15*cos(s*66.+d*8.);
        float pale=1.-smoothstep(.26,.96,abs(d)+.11*paper);
        paper=mix(paper,.5,smoothstep(.36,.91,s)*.89);
        float dry=smoothstep(.14,.74,paper+.15*wash);
        float back=abs(d-.48+.128*sin(21.*s-1.12*age)+.048*cos(s*51.));
        float line=(1.-smoothstep(.024,.168,back))*(.34+.66*dry);
        float edge=smoothstep(.40,.7,abs(d))*(1.-smoothstep(.69,.91,abs(d)));
        // Break the scutes into small fans. Only fragments catch the light.
        vec2 tile=vec2(s*13.+.33*sin(8.*s)+.22*v,v*1.48);
        float fan=fract(tile.x+.34*cos(tile.y*2.6));
        float crest=(1.-smoothstep(.0,.14,abs(fan-.72)))*smoothstep(.28,.73,wash)*pale;
        vec3 dark=vec3(.282,.323,.458);
        vec3 pearl=vec3(.955,.951,.998);
        vec3 base=mix(vec3(.64,.69,.844),pearl,clamp(.7*pale+.31*wash+.15*paper,0.,1.));
        base=mix(base,dark,clamp(line*.94+edge*.4*(1.-paper)+crest*.60,0.,1.));
        base+=vec3(.12,.096,.056)*smoothstep(.64,.82,paper)*wash;
        float density=(.53+.27*dry+.16*wash)*(.68+.32*pale)+.24*line+.21*edge*dry;
        vec2 fan_uv=vec2(s*9.7+.35*sin(s*22.),.5+.413*v);
        vec2 span=vec2(655.,243.)/vec2(1536.,1024.);
        vec2 origin=vec2(57.,685.)/vec2(1536.,1024.);
        vec2 dx=dFdx(fan_uv*span);
        vec2 dy=dFdy(fan_uv*span);
        float f=fract(fan_uv.x);
        vec4 scales=textureGrad(TEXTURE,origin+span*vec2(.848-.76*f,fan_uv.y),dx,dy);
        float fleck=smoothstep(.09,.35,f)*(1.-smoothstep(.69,.975,f))*scales.a;
        float sheen=smoothstep(.11,.69,scales.g)*smoothstep(.34,.61,abs(v));
        float tonal=mix(.71,1.,.5+.5*cos(s*58.-age*1.38));
        base=mix(base,mix(vec3(.35,.365,.56),pearl,smoothstep(.53,.93,scales.g)),fleck*.86*tonal);
        base+=.045*sheen;
        // Pearly scallops follow the spine, fine warm rims lose themselves in wash.
        vec2 grid=vec2(s*40.,v*3.1);
        float b=fract(grid.y)-.5;
        float d2=fract(grid.x+.5*mod(floor(grid.y),2.)-.31*sqrt(max(.0,1.-4.*b*b)));
        float line2=(1.-smoothstep(.018,.084,min(d2,1.-d2)))*smoothstep(.2,.74,wash);
        base=mix(base,vec3(.97,.967,.941),.21+.26*pale);
        base-=line2*vec3(.144,.165,.184);
        c=vec4(base,clamp(density*(.97+.23*fleck)+.12*line2,0.,1.))*vertebra;
    }
    else if(mode==4.0){
        // A breath of pearl. The head supplies coverage and broad values,
        // not the painted pupils or jewellery. Use the same clock as the wake.
        vec2 size=vec2(1536.,1024.);
        vec2 p=UV*size;
        float back=smoothstep(230.,1350.,p.x);
        float wind=age*1.77;
        float across=p.y+.43*p.x+38.*sin(.007*p.x+.002*p.y-wind*.65);
        float drift=sin(.026*across+wind)+.44*sin(.052*across-1.44*wind);
        vec2 q=p+vec2(1.,-.4)*drift*mix(3.,23.,back);
        vec2 dir=vec2(1.,-.49)*(21.+24.*back);
        vec2 up=vec2(.42,1.)*(12.+8.*back);
        // Push the softened half-tones along the swept mane.
        vec4 center=texture(TEXTURE,q/size);
        vec4 wash=center*.24
            +.16*(texture(TEXTURE,(q+dir)/size)+texture(TEXTURE,(q-dir)/size))
            +.12*(texture(TEXTURE,(q+up)/size)+texture(TEXTURE,(q-up)/size))
            +.10*(texture(TEXTURE,(q+dir*2.-up)/size)+texture(TEXTURE,(q-dir*2.+up)/size));
        float pale=smoothstep(.60,.94,wash.g);
        float rim=clamp((center.a-wash.a)*1.8,0.,1.);
        float veil=.5+.24*sin(.024*across-wind*.82)+.17*drift;
        float crest=smoothstep(.66,.96,veil)*smoothstep(.4,.8,pale);
        float bright=clamp(.13+.62*pale+.35*rim+.26*crest,0.,1.);
        vec3 pearl=mix(vec3(.653,.686,.908),vec3(1.,.974,.947),bright);
        vec2 eye=p-vec2(412.,746.);
        float glance=exp(-dot(eye,eye)*.00019);
        float lid=glance*(1.-smoothstep(.19,.56,center.g));
        c.rgb=mix(pearl,wash.rgb,.21)+vec3(.045,.028,.015)*crest-vec3(.34,.29,.20)*lid;
        c.rgb+=glance*(vec3(.48,.27,.10)*answer_gold+vec3(.11,.36,.46)*answer_jade);
        // Leave a low ribbon of dawn on the underside, even over pale skies.
        float chin=(1.-smoothstep(280.,772.,p.x))*smoothstep(644.,980.,p.y);
        float lip=chin*smoothstep(.025,.54,wash.a-texture(TEXTURE,(q+vec2(9.,43.))/size).a);
        c.rgb+=vec3(.19,.072,.001)*chin+vec3(.19,.098,.029)*lip;
        float density=mix(.94,.54,back)*(.58+.34*pale+.17*veil)+.23*rim+.14*crest+.19*lip;
        c.a=vertebra.a*wash.a*clamp(density+.12*reply+.11*glance,.0,.93);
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
