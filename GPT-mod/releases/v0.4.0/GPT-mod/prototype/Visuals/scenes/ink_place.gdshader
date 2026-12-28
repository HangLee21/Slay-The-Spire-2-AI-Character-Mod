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
    else if(mode==11.0){
        // Keep the painted sun and reflected lake in register while the
        // moon thins into the sky at upper right. No clock outside combat.
        vec2 p=(UV*1254.-vec2(335.,365.))/vec2(96.,158.);
        float h=273.+(p.y+.42)*96.+max(p.y+.20,0.)*90.;
        vec2 map_uv=vec2(335.+p.x*96.,h)/1254.;
        c=texture(TEXTURE,map_uv)*vertebra;
        float r=length(p);
        float inner=length(p-vec2(.207,-.16));
        float pearl=smoothstep(.938,.961,inner);
        float edge=1.-smoothstep(.0,.024,abs(r-.961));
        float sun=exp(-6.1*length(p-vec2(.102,-.42)));
        float grain=clamp((c.r-c.b)*1.6+.41,.0,1.);
        float water=smoothstep(.59,.75,p.y)*exp(-abs(p.x-.095)*4.);
        float l=sin(p.y*79.-age*3.3+p.x*5.);
        vec3 sky=c.rgb*mix(vec3(.59,.57,.84),vec3(1.,.95,.98),smoothstep(-.89,-.39,p.y));
        sky+=sun*vec3(.61,.31,.09)*(.69+answer_gold);
        sky+=water*vec3(.68,.42,.17)*(.43+.28*l+answer_gold*.38);
        sky+=answer_jade*vec3(.14,.29,.38)*smoothstep(-.27,.46,p.y);
        vec3 shell=mix(vec3(.71,.44,.32),vec3(1.05,.926,.68),.46+.48*grain+.2*sin(32.*inner+3.*p.y));
        shell+=vec3(.41,.38,.28)*exp(-abs(inner-.957)*61.);
        c.rgb=mix(sky,shell,pearl)+edge*vec3(.48,.39,.3);
        c.a*= (1.-smoothstep(.953,.98,r))*max(pearl,1.-smoothstep(.61,1.15,p.x-p.y)*.84);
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
    else if(mode==10.0){
        // Wind combs a cool shadow and a warm, dry rim through the same
        // painted cloud. Keep the brush grain as the banks cross one another.
        vec2 p=UV;
        float seed=vertebra.r*8.;
        float curl=sin(6.2*p.x+seed+age*.88)+.34*sin(p.x*12.-age*.91+seed);
        p.y+=.06*curl;
        vec2 tex=(vec2(568.,186.)+vec2(680.,330.)*p)/1254.;
        vec4 paint=texture(TEXTURE,tex);
        vec4 veil=texture(TEXTURE,tex+vec2(.016,.014)*vec2(curl,1.));
        float light=smoothstep(.43,.96,.71*paint.g+.29*veil.g);
        float fringe=smoothstep(.19,.47,paint.a-veil.a);
        float fade=smoothstep(.01,.22,UV.x)*(1.-smoothstep(.83,1.,UV.x));
        fade*=smoothstep(.01,.18,UV.y)*(1.-smoothstep(.68,.98,UV.y));
        vec3 fog=mix(vec3(.48,.546,.747),vec3(.99,.963,.93),.16+.84*light);
        fog+=vec3(.07,.045,.035)*fringe;
        c=vec4(fog,vertebra.a*fade*(paint.a*.78+veil.a*.22)*(.69+.23*light+.14*vertebra.g));
    }
    else if(mode==9.0){
        // A single loaded brush leaves a dark root and lifts to pearl.
        float s=UV.x;
        float y=UV.y+.06*sin(12.*s+3.*UV.y);
        float edge=smoothstep(.0,.22,y)*(1.-smoothstep(.57,1.,y));
        float grain=.54+.18*sin(y*15.+s*6.)+.13*sin(y*26.-s*7.);
        vec3 wash=mix(vec3(.60,.63,.777),vec3(1.,.99,.969),smoothstep(.1,.87,s+grain*.48-.28*y));
        c=vec4(wash,edge*(.43+grain)*smoothstep(.0,.21,s))*vertebra;
    }
    else if(mode==7.0){
        // Pearl flank. The surface rolls across the light as it turns.
        float s=UV.x;
        float v=UV.y*2.-1.;
        float z=sqrt(max(0.,1.-v*v));
        float phi=asin(clamp(v,-.999,.999));
        float phase=sin(15.*s-age*1.46);
        float roll=phi+.26*phase+.18*sin(25.*s+1.5);
        float light=(.54-vertebra.r)*1.38+.14*phase;
        float key=clamp(.08+.84*z+light*v,0.,1.);
        float edge=smoothstep(.76,.997,abs(v));
        vec3 silver=vec3(.381,.423,.613);
        vec3 pearl=vec3(1.,.982,.956);
        vec3 base=mix(silver,pearl,key);
        float belly=1.-smoothstep(-.95,-.54,roll);
        base=mix(base,vec3(.996,.876,.759),belly*.53);
        // Two overlapping rows of half-round plates follow the arc.
        float x=69.*s+2.*smoothstep(.77,1.,s)+.13*sin(roll*2.+s*22.);
        float y=roll*2.28;
        vec2 a=vec2(fract(x),fract(y)-.5);
        vec2 b=vec2(fract(x+.5),fract(y+.5)-.5);
        float ca=length(a*vec2(1.,1.24))-.555;
        float cb=length(b*vec2(1.,1.24))-.555;
        float scute=(a.x>b.x ? ca : cb);
        if(scute>.0){scute=(a.x>b.x ? cb : ca);}
        float aa=clamp(fwidth(x)*.52,.026,.15);
        float line=1.-smoothstep(.0,aa+.04,abs(scute+.023));
        float facet=smoothstep(-.42,-.08,scute);
        float scatter=.5+.27*sin(64.*s+roll*3.)+.23*cos(117.*s-2.*roll);
        float ink=smoothstep(.085,.176,s)*(.36+.32*scatter)*smoothstep(.11,.54,vertebra.g)*(1.-.72*belly)*(1.-edge);
        base+=ink*(vec3(.092,.075,.049)*facet-vec3(.26,.223,.205)*line);
        float sheen=exp(-16.*pow(abs(v-light*.63-.08*sin(s*52.)),2.));
        base+=vec3(.041,.046,.043)*sheen*(.33+scatter+.52*reply);
        base=mix(base,vec3(1.,.95,.863),edge*.78);
        base+=.021*sin(roll*20.+s*67.+sin(roll*8.+s*37.));
        float density=(1.-smoothstep(.69+.06*sin(s*44.+phase),.999,abs(v)))*(.98-.095*scatter+.115*line);
        c=vec4(base,density*vertebra.a);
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
        wash=mix(wash,center,.77-.26*back);
        float pale=smoothstep(.60,.94,wash.g);
        float rim=clamp((center.a-wash.a)*1.8,0.,1.);
        float veil=.5+.24*sin(.024*across-wind*.82)+.17*drift;
        float crest=smoothstep(.66,.96,veil)*smoothstep(.4,.8,pale);
        float bright=clamp(.13+.62*pale+.35*rim+.26*crest,0.,1.);
        vec3 pearl=mix(vec3(.653,.686,.908),vec3(1.,.974,.947),bright);
        vec2 eye=p-vec2(412.,746.);
        float glance=exp(-dot(eye,eye)*.00019);
        float lid=glance*(1.-smoothstep(.19,.56,center.g));
        c.rgb=mix(pearl,wash.rgb,.62)+vec3(.045,.028,.015)*crest-vec3(.34,.29,.20)*lid;
        c.rgb+=glance*(vec3(.48,.27,.10)*answer_gold+vec3(.11,.36,.46)*answer_jade);
        // Leave a low ribbon of dawn on the underside, even over pale skies.
        float chin=(1.-smoothstep(280.,772.,p.x))*smoothstep(644.,980.,p.y);
        float lip=chin*smoothstep(.025,.54,wash.a-texture(TEXTURE,(q+vec2(9.,43.))/size).a);
        c.rgb+=vec3(.19,.072,.001)*chin+vec3(.19,.098,.029)*lip;
        float density=mix(1.21,.81,back)*(.58+.34*pale+.17*veil)+.23*rim+.14*crest+.19*lip;
        c.a=(1.-.22*smoothstep(774.,1460.,p.x))*vertebra.a*wash.a*clamp(density+.12*reply+.11*glance,.0,.93);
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

