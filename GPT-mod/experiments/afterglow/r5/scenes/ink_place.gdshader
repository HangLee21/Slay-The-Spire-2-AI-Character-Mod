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
    else if(mode==7.0){
        // Pearl scales appear in broken bands through the mist.
        float s=UV.x;
        float v=UV.y*2.-1.;
        float y=.5+(.33+.112*abs(v))*v;
        float u=4.15*s+1.63*s*s+.042*v+.085*sin(19.*s);
        float phase=fract(u);
        vec2 origin=vec2(57.,685.)/vec2(1536.,1024.);
        vec2 span=vec2(655.,243.)/vec2(1536.,1024.);
        vec2 dx=dFdx(vec2(-u*.8,y)*span);
        vec2 dy=dFdy(vec2(-u*.8,y)*span);
        vec4 a=textureGrad(TEXTURE,origin+span*vec2(.832-.8*phase,y),dx,dy);
        vec4 b=textureGrad(TEXTURE,origin+span*vec2(1.632-.80*max(phase,.811),y),dx,dy);
        c=mix(a,b,smoothstep(.815,1.,phase))*vertebra;
        c.a*=.8+.2*cos(age*2.13-15.*s+v*3.);
        float rim=smoothstep(.54,.9,abs(v));
        c.rgb+=vec3(.18,.15,.135)*rim;
        float glint=exp(-18.*pow(abs(v+.39+.21*sin(s*17.-age*1.37)),2.));
        c.rgb+=glint*vec3(.134,.134,.143)*(.72+.28*sin(27.*s-3.*age));
        c.rgb+=vec3(.099,.133,.14)*max(0.,cos(age*2.23-s*19.))*.54;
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
        c.rgb=pearl+vec3(.045,.028,.015)*crest-vec3(.219,.206,.112)*lid;
        c.rgb+=glance*(vec3(.48,.27,.10)*answer_gold+vec3(.11,.36,.46)*answer_jade);
        // Leave a low ribbon of dawn on the underside, even over pale skies.
        float chin=(1.-smoothstep(280.,772.,p.x))*smoothstep(644.,980.,p.y);
        float lip=chin*smoothstep(.025,.54,wash.a-texture(TEXTURE,(q+vec2(9.,43.))/size).a);
        c.rgb+=vec3(.19,.072,.001)*chin+vec3(.19,.098,.029)*lip;
        float density=mix(.86,.42,back)*(.58+.34*pale+.17*veil)+.23*rim+.14*crest+.19*lip;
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
