shader_type canvas_item;
uniform vec2 unit_x;
uniform vec2 unit_y;
uniform vec2 offset;
varying vec2 bodice;
void vertex(){
    bodice=offset+VERTEX.x*unit_x+VERTEX.y*unit_y;
}
void fragment(){
    float x=bodice.x;
    float piping=650.-50.*smoothstep(476.,682.,x)
                +34.*smoothstep(677.,828.,x)-17.*smoothstep(832.,945.,x);
    float fold=708.+21.*smoothstep(920.,976.,x);
    float h=bodice.y-piping;
    float hem=min(h,max(bodice.y-fold,(921.-x)*1.4));
    COLOR.a=smoothstep(.06,.973,COLOR.a)*smoothstep(-4.,6.,hem);
    float shade=(1.-smoothstep(0.,119.,hem))*.93;
    COLOR.rgb*=mix(vec3(1.012,1.,.995),vec3(.716,.665,.748),shade);
}
