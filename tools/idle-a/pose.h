// Performance curves use seconds. Positive yaw looks screen-right, pitch nods down.
constexpr int duration[]={6,9,9,8,7,5,7,6,3,5};
struct Pose {
    int clip;
    double phase, breath, shift, rise, forward, twist, jaw, smile, blink;
    double lookX,lookY,brow,lamp=0, warmth=0, settle=0;
    double read=0, concern=0, neutral=0;
    double amber=0, red=0, power=1;
    double sy,cy,sp,cp,sr,cr;

    Pose(int frame,int id):clip(id){
        double end=duration[id];
        phase=double(frame)/(30*duration[id]-1);
        double t=end*phase;
        auto beat=[t](double a,double b,double c,double d){return pulse(a,b,c,d,t);};
        auto wink=[t](double at,double length=1.0){
            return pulse(-.097*length,0,.026*length,.180*length,t-at);
        };
        // Clavicles lead cervical motion. Shorter inhale, slow release, no
        // periodic root translation or fixed interval for the eyes.
        double follow=0;
        breath=0;
        auto inhale=[&](double begin,double peak,double finish,double amp){
            breath+=amp*beat(begin,peak,peak+.055,finish);
            follow+=amp*beat(begin+.16,peak+.19,peak+.25,fmin(end,finish+.17));
        };
        double yaw=0,pitch=0,roll=0,fixX=0,fixY=0;
        shift=0; rise=0; forward=0; twist=0;
        switch(id){
        case 0: { // W: recognition before a small nod, then re-establish eye contact.
            inhale(0,1.12,3.16,.78);
            inhale(3.08,4.19,5.93,.68);
            double focus=beat(.03,.66,1.02,1.7), nod=beat(1.09,1.61,1.64,2.37);
            double recover=beat(1.83,2.44,2.55,3.19), ease=beat(.88,2.44,2.74,5.74);
            yaw=-1.86*ease+.64*recover;
            pitch=-1.28*focus+4.44*nod-1.14*recover;
            roll=-.51*focus+1.62*ease;
            rise=5.3*nod-2.1*recover;
            shift=-4.6*ease;
            forward=16*ease+6*nod; twist=-.57*ease;
            brow=1.31*focus+.45*recover-.38*nod;
            lamp=beat(.11,.62,.69,1.82);
            jaw=beat(.51,1.09,5.10,5.77);
            smile=beat(.34,1.23,2.72,5.31)+.18*recover;
            warmth=beat(.89,1.51,2.78,5.03);
            blink=wink(1.47,.96);
            fixX=-2.7*beat(.03,.19,.22,.36);
            fixY=1.3*beat(1.18,1.49,1.61,1.94);
            break;
        }
        case 1: { // A: alert, slow two-cycle breathing; tiny refixations.
            inhale(.02,1.67,4.38,1.03);
            inhale(4.21,5.94,8.91,.91);
            double a=beat(.1,2.07,2.21,4.89), b=beat(3.46,6.16,6.46,8.93);
            double pause=beat(2.86,3.51,3.56,4.29);
            yaw=2.04*a-1.76*b-.55*pause;
            pitch=-.39*a+.92*pause+.54*b;
            roll=-1.07*a+1.27*b;
            shift=6.41*a-6.16*b; twist=.61*a-.68*b;
            forward=5.7*a-3.31*b;
            jaw=beat(.51,1.13,7.9,8.65);
            smile=.38*beat(1.04,2.38,2.75,4.46)+.32*beat(5.14,6.48,6.68,8.42);
            brow=.57*a-.40*pause+.24*b;
            blink=wink(3.36);
            fixX=2.46*beat(1.11,1.245,1.84,1.97)-2.62*beat(5.27,5.39,6.24,6.35);
            fixY=.86*beat(3.22,3.49,3.81,4.05);
            break;
        }
        case 2: { // B: shift the weight over one shoulder, exhale and straighten.
            inhale(0,1.43,4.81,.83);
            inhale(4.68,6.56,8.97,1.13);
            double lean=beat(.48,2.36,2.54,6.21), rest=beat(1.47,3.51,3.76,5.92);
            double center=beat(4.90,6.85,7.03,8.96);
            yaw=-2.8*lean+.96*rest+1.67*center;
            roll=-3.02*lean+.63*rest+.87*center;
            pitch=.93*lean+1.37*rest-1.04*center;
            rise=4.8*rest; shift=-14.4*lean+4.72*center;
            forward=-19*lean+7*center; twist=-1.52*lean+.65*center;
            settle=rest;
            jaw=beat(.35,.99,7.79,8.59);
            smile=-.43*rest+.49*center;
            brow=-.48*rest+.68*center;
            blink=wink(1.31,1.12)+wink(5.77,.9);
            fixX=-3.42*beat(.83,.98,1.66,1.84)+1.8*beat(5.69,5.84,6.33,6.47);
            fixY=1.85*beat(2.61,2.83,3.42,3.60);
            break;
        }
        case 3: { // C: eyes lead a brief off-camera glance and lead the return.
            inhale(.17,1.52,3.77,.93);
            inhale(3.86,5.40,7.98,1.06);
            double turn=beat(2.33,3.35,3.82,5.21);
            double pre=beat(0,1.22,1.49,2.83),back=beat(4.19,5.61,5.86,7.97);
            yaw=-1.05*pre+4.68*turn-1.36*back;
            pitch=.81*turn-.77*back;
            roll=-.89*pre+1.38*turn-.68*back;
            shift=-3*pre+10.3*turn-4.45*back;
            twist=1.06*turn-.36*back; forward=6.12*turn;
            jaw=beat(.72,1.29,6.97,7.64);
            smile=.42*pre-.34*turn+.59*back;
            brow=.91*turn-.24*back;
            blink=wink(1.32,.91)+wink(4.38,1.03);
            fixX=10.64*beat(2.15,2.305,4.29,4.44)+1.68*beat(3.28,3.39,3.81,3.94);
            fixY=.89*turn;
            break;
        }
        case 4: { // D: an attentive tilt and a genuine closed-lip smile.
            inhale(.05,1.20,3.28,.84);
            inhale(3.02,4.54,6.97,1.08);
            double soft=beat(.05,1.36,1.73,2.93), tilt=beat(1.98,3.54,3.89,6.83);
            double lift=beat(2.05,2.72,2.9,3.71);
            yaw=1.2*soft-1.96*tilt; roll=-.64*soft+2.48*tilt;
            pitch=1.04*soft-.72*lift+1.37*tilt;
            shift=3.8*soft+9.6*tilt; forward=21*tilt; twist=.92*tilt;
            jaw=beat(.29,.96,6.17,6.82);
            smile=-.41*soft+1.40*beat(2.24,3.48,3.76,6.39);
            warmth=beat(2.40,3.54,4.06,6.06);
            brow=-.32*soft+1.04*lift+.27*tilt;
            blink=wink(2.05,1.06)+wink(5.79,.91);
            fixX=-2.14*beat(1.23,1.37,2.01,2.13);
            fixY=1.11*soft;
            break;
        }
        case 5: { // E: register a line below the lens, read and come back.
            inhale(.04,1.4,3.16,.80);
            inhale(2.83,3.77,4.97,.73);
            double down=beat(.42,1.18,2.19,3.19);
            double tilt=beat(.29,1.31,1.41,2.6);
            double up=beat(2.52,3.35,3.56,4.91);
            read=beat(.245,.404,2.43,2.61);
            yaw=-1.79*tilt+1.15*up+.88*beat(1.39,2.18,2.44,3.33);
            pitch=5.32*down-1.37*up;
            roll=-1.45*tilt+.92*up;
            shift=-5.8*tilt+3.65*up;
            rise=4.28*down;
            forward=22*down+7*up;
            twist=-.76*tilt+.42*up;
            jaw=beat(.30,.83,4.04,4.72);
            smile=-.22*down+.66*up;
            neutral=.34*down;
            brow=.78*beat(.06,.33,.45,.85)-.46*down+.40*up;
            blink=wink(2.54,.97);
            fixX=-3.8*beat(.23,.44,1.21,1.34)+3.6*beat(1.54,1.68,2.35,2.57);
            break;
        }
        case 6: { // F: continuous open-eyed inspection, two precise saccades.
            inhale(.12,1.33,3.55,.92);
            inhale(3.36,4.78,6.98,1.01);
            double scan=beat(.74,1.76,2.83,4.05);
            double process=beat(2.47,4.45,4.99,6.91);
            double focus=beat(.06,.79,5.91,6.91);
            amber=1;
            power=.99+.129*sin(8*3.141592653589793*phase);
            read=beat(.61,.78,3.19,3.38);
            yaw=-2.48*scan+2.13*process;
            pitch=2.83*scan+.36*process;
            roll=.76*scan-1.16*process;
            shift=-6.8*scan+6.1*process;
            forward=11.8*scan-5.36*process;
            twist=-.51*scan+.66*process;
            jaw=beat(.07,.70,6.26,6.9);
            neutral=beat(.55,1.11,5.85,6.46);
            smile=-.95*focus+.39*process;
            brow=-.37*focus+.57*beat(3.19,3.87,4.31,5.39);
            blink=0;
            fixX=-3.64*beat(.65,.82,1.50,1.62)+3.57*beat(1.91,2.04,2.86,3.03)
                 +4.4*beat(3.17,3.4,4.4,4.55)-1.9*beat(5.03,5.17,5.77,5.88);
            fixY=.95*process;
            break;
        }
        case 7: { // G: settle, one unhurried blink, refocus on the viewer.
            inhale(.02,1.68,3.56,1.07);
            inhale(3.39,4.49,5.95,.84);
            double turn=beat(.17,1.41,1.72,3.26);
            double dip=beat(1.8,2.56,2.63,3.51);
            double focus=beat(2.62,4.22,4.36,5.98);
            amber=1;
            power=.99+.129*sin(6*3.141592653589793*phase);
            yaw=2.64*turn-1.78*focus;
            pitch=1.17*turn+1.92*dip-.58*focus;
            roll=-1.59*turn+1.05*focus;
            shift=7.18*turn-4.96*focus;
            rise=1.96*dip;
            forward=-12*turn+12*focus;
            twist=.81*turn-.63*focus;
            jaw=beat(.21,.84,5.13,5.85);
            neutral=beat(.74,1.21,4.53,5.34);
            smile=-.82*beat(.24,1.04,4.57,5.57);
            brow=.58*turn-.60*dip+.21*focus;
            blink=wink(2.43,1.45);
            fixX=5.3*beat(.22,.41,1.25,1.4)+2.76*beat(1.29,1.45,2.34,2.52)
                 -3.24*beat(2.39,2.63,3.5,3.65);
            fixY=1.4*turn;
            break;
        }
        case 8: { // H: front-load confirmation so it reads during navigation.
            inhale(.06,1.29,2.99,.83);
            double nod=beat(.055,.53,.58,1.13);
            double lift=beat(.62,1.27,1.39,2.89);
            double ease=beat(.37,1.21,1.56,2.96);
            amber=smooth(.36,.018,t);
            lamp=beat(.29,.5,.56,1.11);
            yaw=.83*nod-1.44*ease;
            pitch=4.14*nod-1.38*lift;
            roll=-.63*nod+1.08*ease;
            shift=2.45*nod-4.11*ease; rise=4.1*nod;
            forward=7*nod+13*ease; twist=-.38*ease;
            jaw=beat(.07,.49,2.19,2.89);
            smile=1.13*beat(.05,.75,1.39,2.72);
            warmth=beat(.42,.9,1.31,2.23);
            brow=.68*lift-.23*nod;
            blink=wink(.48,.90);
            fixY=1.5*nod;
            break;
        }
        case 9: { // I: notice the exception, briefly apologize, relax.
            inhale(.04,1.03,2.55,.74);
            inhale(2.42,3.53,4.99,.90);
            double query=beat(.19,1.04,1.35,2.47);
            double dip=beat(1.28,2.01,2.15,2.91);
            double recover=beat(2.14,3.24,3.44,4.94);
            red=beat(0,.24,1.86,2.64);
            power=.96+.09*beat(.04,.37,.49,1.64);
            yaw=-1.76*query+1.10*recover;
            pitch=.47*query+2.89*dip-.87*recover;
            roll=1.93*query-.85*recover;
            shift=-5.82*query+4.04*recover;
            rise=2.22*dip; forward=-10.4*query+12.6*recover;
            twist=-.73*query+.48*recover;
            jaw=beat(.1,.57,4.16,4.89);
            neutral=beat(.49,.86,2.26,3.29);
            smile=-1.14*query-.82*dip+.37*recover;
            concern=.88*query+.54*dip;
            brow=-.61*query+.37*dip+.45*recover;
            blink=wink(1.94,1.19);
            fixX=-3.14*beat(.36,.49,1.25,1.39);
            fixY=1.2*query+3.93*dip;
            break;
        }}
        shift+=1.22*follow;
        rise-=9.32*follow;
        forward+=7.93*follow;
        pitch-=.69*follow;
        yaw*=rad; pitch*=rad; roll*=rad;
        sy=sin(yaw);cy=cos(yaw);sp=sin(pitch);cp=cos(pitch);sr=sin(roll);cr=cos(roll);
        lookX=fixX-44*sy;
        lookY=fixY-39*sp;
    }
    V rotate(V p)const{
        V q={cy*p.x+sy*p.z,p.y,cy*p.z-sy*p.x};
        V r={q.x,cp*q.y+sp*q.z,cp*q.z-sp*q.y};
        return {cr*r.x-sr*r.y,sr*r.x+cr*r.y,r.z};
    }
};
