shader_type canvas_item;
render_mode unshaded;
// The mesh is authored in 1254px source coordinates. All joints rotate
// about the seated pelvis or their local attachment. Feet are not skinned.
uniform vec4 hinge;
uniform vec2 sway;
uniform vec2 gaze;
uniform vec2 lantern;
uniform float ember;
uniform float flicker;
varying vec2 p;

vec2 rotate2(vec2 v, float r){
    float c=cos(r), s=sin(r);
    return vec2(v.x*c-v.y*s,v.x*s+v.y*c);
}
vec3 pitch(vec3 p0,vec3 pivot,float a){
    vec3 v=p0-pivot;
    return pivot+vec3(v.x,rotate2(v.yz,a));
}
void vertex(){
    vec2 q=UV*1254.;
    // The membrane sits in front of the face. Its distant edge opens
    // later than the shoulders. The skirt takes the motion down to zero.
    float body=smoothstep(210.,451.,q.x)*(1.-smoothstep(715.,984.,q.y));
    float head=smoothstep(364.,571.,q.x)*(1.-smoothstep(525.,684.,q.y));
    float wing=smoothstep(475.,636.,q.y)*(1.-smoothstep(738.,985.,q.y))*smoothstep(294.,508.,q.x);
    float hair=(1.-smoothstep(349.,613.,q.x))*(1.-smoothstep(643.,940.,q.y))*smoothstep(182.,418.,q.x);
    float tail=(1.-smoothstep(189.,330.,q.x))*smoothstep(689.,790.,q.y)*(1.-smoothstep(861.,1026.,q.y));
    vec3 model=vec3(q,134.*body+86.*head+136.*wing);
    vec3 spine=pitch(model,vec3(681.,976.,0.),hinge.x);
    vec3 crown=pitch(spine,vec3(672.,610.,spine.z-161.),hinge.y);
    crown.xy=vec2(675.,606.)+rotate2(crown.xy-vec2(675.,606.),.075-1.04*hinge.y);
    vec3 membrane=pitch(spine,vec3(538.,833.,58.),hinge.z);
    membrane.xy=vec2(648.,798.)+rotate2(membrane.xy-vec2(648.,798.),sway.x*.58);
    vec3 posed=mix(mix(spine,crown,head),membrane,wing);
    posed.xy+=hair*vec2(21.*hinge.w,34.*hinge.w);
    posed.xy+=tail*(rotate2(q-vec2(211.,973.),sway.y)-(q-vec2(211.,973.)));
    p=posed.xy-vec2(590.,1068.);
    VERTEX=p;
}

// A moving upper lid uncovers the original iris. The closed lash bows
// down and pivots at the two corners. No dissolve between unrelated faces.
void fragment(){
    vec4 c=COLOR;
    vec2 q=UV*1254.;
    if(q.x>713. && q.x<808. && q.y>499. && q.y<564.){
        float u=clamp((q.x-728.)/65.,0.,1.);
        float bow=4.*u*(1.-u);
        float closed=521.8+19.5*u+10.2*bow;
        float open=521.8+16.*u-6.7*bow;
        float edge=mix(closed,open,gaze.x);
        float bottom=524.+22.*u+19.2*bow;
        float zone=smoothstep(718.,734.,q.x)*(1.-smoothstep(789.,801.,q.x));
        float lid=smoothstep(502.,513.,q.y)*(1.-smoothstep(bottom,bottom+4.,q.y))*zone;
        float reveal=smoothstep(edge-1.5,edge+1.5,q.y)*smoothstep(.0,.08,gaze.x);
        vec3 skin=mix(vec3(.794,.496,.495),vec3(1.,.824,.777),smoothstep(506.,544.,q.y));
        skin+=vec3(.056,.023,.018)*bow-.11*exp(-abs(q.y-edge)*.26);
        float fillet=1.-smoothstep(1.55,3.7,abs(q.y-edge)/(1.+bow*.56));
        float lash=fillet*(1.-smoothstep(.46,1.,gaze.x))*smoothstep(722.,736.,q.x)*(1.-smoothstep(786.,795.,q.x));
        float tip=1.-smoothstep(.0,1.,(q.x-723.)/18.);
        float flick=1.-smoothstep(.6,2.1,abs(q.y-(edge+8.*tip)));
        lash=max(lash,flick*tip*smoothstep(721.,730.,q.x)*(1.-gaze.x));
        float mask=lid*(1.-reveal)*(1.-smoothstep(.70,1.,gaze.x));
        c.rgb=mix(c.rgb,skin,mask);
        c.rgb=mix(c.rgb,vec3(.234,.103,.154),lash);
        float glint=length(q-vec2(768.-gaze.y*3.,535.));
        c.rgb+=vec3(.33,.27,.22)*gaze.x*(1.-smoothstep(1.,3.2,glint));
    }
    float key=smoothstep(.14,.95,.82-.56*UV.x+.21*UV.y);
    vec2 delta=(p-lantern)*vec2(.005,.006);
    float glow=exp(-dot(delta,delta))*ember;
    float hi=smoothstep(.18,.93,c.r);
    c.rgb=c.rgb*vec3(.899,.94,1.072)+hi*vec3(.145,.082,.02)*(key*flicker+1.28*glow);
    COLOR=c;
}
