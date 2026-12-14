#pragma once

// Evaluate the light in the original skin UVs. The source itself defines the
// ring, its perspective and its soft spill; no additional geometry or shadow.
inline V indicator(double x,double y,V base,const Pose& p){
    double on=p.amber+p.red;
    if(on<=0)return base;
    double dx=x-804.8,dy=y-207.1;
    double region=smooth(1.,.66,sq((dx+.24*dy)/24.)+sq(dy/29.));
    if(region<=0)return base;

    // Estimate the original cyan contribution relative to nearby unlit
    // skin. Decrease the baseline near the darker hairline to avoid tinting it.
    double skin=smooth(46,108,base.x);
    double excess=base.z-.78*base.x-.22*base.y+lerp(5.,21.,skin);
    double coverage=region*smooth(0,24,excess);
    if(coverage<=0)return base;
    double spill=clamp(excess/106.);
    double luma=.22*base.x+.69*base.y+.09*base.z;
    double core=smooth(130.,238.,luma);

    // Preserve the source luminance texture under the glow. Power modulates
    // only the emissive component, so a pulse never brightens the whole face.
    V warm=V{10,-5,-12}+V{40,-10,-49}*spill+V{25,15,-36}*core;
    V ruby=V{10,-5,-12}+V{56,-41,-40}*spill+V{22,-42,-51}*core;
    double radiance=luma+(p.power-1.)*(39.*spill+109.*core);
    V lit=V{radiance,radiance,radiance}+mix(warm,ruby,p.red/on);
    lit.x=fmin(255.,lit.x);
    return mix(base,lit,coverage*on);
}
