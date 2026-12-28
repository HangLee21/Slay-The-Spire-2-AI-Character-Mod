shader_type canvas_item;
render_mode unshaded;
uniform vec2 lantern;
uniform float ember;
uniform float flicker;
varying vec2 p;
void vertex(){ p=VERTEX; }
void fragment(){
    vec4 c=COLOR;
    // The gold wash follows the paper dragon in the sprite's own frame.
    float key=smoothstep(.14,.95,.82-.56*UV.x+.21*UV.y);
    vec2 delta=(p-lantern)*vec2(.005,.006);
    float glow=exp(-dot(delta,delta))*ember;
    float hi=smoothstep(.18,.93,c.r);
    c.rgb=c.rgb*vec3(.899,.94,1.072)+hi*vec3(.145,.082,.02)*(key*flicker+1.28*glow);
    COLOR=c;
}
