#pragma once

// Hair guides traced in the UV space of hero-still.jpg, from roots towards
// tips. The guide ribbon is wide enough to carry a group of photographed hairs
// together, including the thin flyaways along the outside edge.
struct Hair {
    struct Guide {
        double x0,y0,x1,y1,x2,y2,x3,y3, radius, bend, delay;
    };
    struct Force { double side, vertical; };
    V sway{}, spring{};
    double lag=0, spec=0, arc=0;

    void fit(double x,double y){
        *this=Hair{};
        if(x<686||x>1198||y>339||x<0||x>=W||y>=H)return;
        static constexpr Guide locks[]={
            // Rear crown and the parting on the shadow side.
            {800,101, 804, 53, 856,  3, 871,  4, 22,1.12,.14},
            {818,129, 831, 40, 932,  0,1035, -1, 36, .96,.10},
            {846,137, 828, 41, 983,-12,1063, 30, 23,1.09,.05},
            // Two arches above the brow and the two forward curling tips.
            {889,148, 871, 37,1004, 14,1090, 75, 27, .99,.04},
            {932,146, 948, 66,1046, 43,1108,144, 22,1.23,.12},
            {980,146,1040, 61,1100,208,1132,127, 17,1.03,.17},
            {1006,135,1084,110,1081,244,1153,179,18,1.19,.08},
            // Shorter side sections are stiffer than the swept forelock.
            {1138,265,1187,135,1108, 59,1045, 27,24,.72,.03},
            {1139,300,1125,253,1091,207,1145,227,19,.49,.01},
            {771,246, 729,192, 699, 77, 790, 63, 21,.84,.13},
            {753,292, 683,232, 717,102, 806, 98, 27,.62,.03}
        };
        // Anchor the hairline. Keep the indicator, brows and ear completely
        // outside the deformation and specular response.
        double edge=143+132*smooth(825,733,x)+135*smooth(1011,1133,x);
        double free=smooth(edge+2,edge-28,y)*smooth(21,55,hypot(x-805,y-207));
        if(!free)return;
        double total=0, springTime=0, sheen=0, phase=0;
        for(const auto& g:locks){
            double best=1e9,along=0,tx=0,ty=0;
            double px=g.x0,py=g.y0;
            constexpr int parts=24;
            for(int i=1;i<=parts;++i){
                double s=double(i)/parts,r=1-s;
                double qx=r*r*r*g.x0+3*r*r*s*g.x1+3*r*s*s*g.x2+s*s*s*g.x3;
                double qy=r*r*r*g.y0+3*r*r*s*g.y1+3*r*s*s*g.y2+s*s*s*g.y3;
                double dx=qx-px,dy=qy-py;
                double a=clamp(((x-px)*dx+(y-py)*dy)/(dx*dx+dy*dy));
                double d=sq(x-px-a*dx)+sq(y-py-a*dy);
                if(d<best){best=d;along=(i-1+a)/parts;tx=dx;ty=dy;}
                px=qx;py=qy;
            }
            double w=exp(-best/sq(g.radius));
            if(w<.001)continue;
            double inv=1./hypot(tx,ty);
            tx*=inv;ty*=inv;
            // A loose lock bends more easily across the shaft than along it.
            double flex=w*g.bend*smooth(0,.69,along);
            sway=sway+V{3.95-1.25*tx*tx,-1.48-1.25*tx*ty,1.78*tx}*flex;
            spring=spring+V{-.56-1.27*ty*tx,3.25-1.27*ty*ty,1.63*ty}*flex;
            springTime+=w*(g.delay+.063*along);
            sheen+=w*(1-.4*ty*ty)*smooth(.02,.43,along);
            phase+=w*(along-.58+.16*ty);
            total+=w;
        }
        if(total<.01)return;
        double falloff=total>1 ? free/total : free*2./(1+total*total);
        sway=sway*(.87*falloff); spring=spring*(.87*falloff);
        lag=springTime/total;
        arc=phase/total;
        // Suppress reflected light on the pale background and loose flyaway gaps.
        Pixel p=source[int(clamp(y,0,H-1))*W+int(x)];
        spec=.82*falloff*sheen*smooth(210,125,p.b)*smooth(10,53,p.r);
    }

    // Follow-through and settling impulses are timed to each performance,
    // measured in seconds. Long locks respond slightly later than short ones.
    Force drive(double t,int clip)const{
        double s=t*duration[clip]-lag;
        auto peak=[s](double center,double width){return exp(-sq((s-center)/width));};
        double side,down;
        switch(clip){
        case 0: // greeting and nod
            side=.82*peak(.93,.60)-.52*peak(2.17,.49)+.33*peak(3.81,.93);
            down=-1.04*peak(1.17,.36)+.90*peak(1.78,.34)-.34*peak(2.26,.37);
            break;
        case 1: // breathing with two small turns
            side=-.94*peak(1.31,.88)+.41*peak(2.73,.71)+.99*peak(5.05,1.06)-.51*peak(7.22,.89);
            down=.56*peak(1.10,.68)-.31*peak(2.15,.59)+.44*peak(5.62,.83)-.45*peak(7.25,1.23);
            break;
        case 2: // settle at the shoulder, then straighten
            side=1.06*peak(1.28,.77)-.54*peak(2.57,.72)-.87*peak(4.83,1.02)+.44*peak(6.65,.84);
            down=-.44*peak(1.10,.72)+.42*peak(2.48,.64)+.64*peak(5.26,.86)-.48*peak(7.26,.77);
            break;
        case 3: // rightward glance and return
            side=.35*peak(1.18,.74)-1.13*peak(2.75,.65)+1.07*peak(4.23,.65)-.48*peak(5.36,.54);
            down=.31*peak(1.09,.57)+.50*peak(3.22,.53)-.66*peak(4.59,.67)+.32*peak(6.43,.76);
            break;
        case 4: // smile and tilt
            side=.32*peak(1.07,.62)-1.03*peak(2.92,.88)+.84*peak(4.87,.83)-.29*peak(6.17,.44);
            down=.45*peak(1.68,.81)-.37*peak(3.50,.67)+.68*peak(4.45,.80)-.30*peak(5.78,.55);
            break;
        case 5: // focus below, then look back up
            side=.89*peak(.68,.54)-.57*peak(1.34,.46)-.77*peak(2.68,.67)+.57*peak(3.48,.53);
            down=-.83*peak(.55,.4)+.95*peak(1.17,.41)-.76*peak(2.94,.52)+.46*peak(3.76,.51);
            break;
        case 6: // follow the line
            side=.91*peak(1.16,.72)-.68*peak(2.12,.61)-.81*peak(3.35,.88)+.73*peak(5.41,.94);
            down=.40*peak(.92,.47)-.34*peak(2.58,.82)+.51*peak(4.38,.83)-.47*peak(5.92,.7);
            break;
        case 7: // concentration and recovery
            side=-.97*peak(.81,.57)+.55*peak(1.81,.5)+.87*peak(2.88,.67)-.65*peak(4.86,.76);
            down=.39*peak(1.01,.69)-.47*peak(1.93,.4)+.80*peak(2.52,.33)-.48*peak(3.63,.66);
            break;
        case 8: // early confirmation nod
            side=.38*peak(.49,.36)-.54*peak(1.28,.34)+.44*peak(2.08,.47);
            down=-.92*peak(.15,.26)+.97*peak(.59,.28)-.57*peak(1.11,.3)+.26*peak(1.72,.41);
            break;
        default: // questioning tilt
            side=-.82*peak(.71,.47)+.41*peak(1.42,.36)+.74*peak(2.18,.51)-.46*peak(3.37,.72);
            down=.38*peak(.73,.54)-.59*peak(1.58,.40)+.76*peak(2.17,.42)-.48*peak(2.97,.48);
        }
        double e=smooth(0,.10,t)*smooth(1,.88,t);
        return {e*side,e*down};
    }
    V offset(double t,int clip)const{
        if(lag==0||t<=0||t>=1)return {};
        auto f=drive(t,clip);
        return sway*f.side+spring*f.vertical;
    }
    double gloss(double t,int clip)const{
        if(spec==0||t<=0||t>=1)return 0;
        auto f=drive(t,clip);
        double lean=.91*f.side-.57*f.vertical;
        // Move a broad anisotropic glint along the lock, subtracting the
        // neutral lobe already baked into the photographed texture.
        double glint=exp(-sq((arc-.16*lean)/.23))-exp(-sq(arc/.23));
        return spec*(.162*glint+.037*lean);
    }
};
