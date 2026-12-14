// Idle A. Camera units are pixel distances on the source portrait's focal plane.
// RGB24 in/out; no graphics runtime or dependencies in the web client.
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#ifdef _WIN32
#include <io.h>
#include <fcntl.h>
#endif

constexpr int W=1920, H=768, N=270, S=1254;
constexpr double rad=3.141592653589793/180;
struct V {
    double x,y,z;
    V operator+(V a)const{return {x+a.x,y+a.y,z+a.z};}
    V operator-(V a)const{return {x-a.x,y-a.y,z-a.z};}
    V operator*(double a)const{return {x*a,y*a,z*a};}
};
inline double sq(double v){return v*v;}
inline double clamp(double v,double a=0,double b=1){return v<a?a:v>b?b:v;}
inline double lerp(double a,double b,double t){return a+(b-a)*t;}
inline V mix(V a,V b,double t){return a+(b-a)*t;}
inline double smooth(double a,double b,double t){
    double u=clamp((t-a)/(b-a)); return u*u*(3-2*u);
}
inline double pulse(double a,double b,double c,double d,double t){
    return smooth(a,b,t)*smooth(d,c,t);
}
inline double bell(double x,double y,double rx,double ry){
    return exp(-sq(x/rx)-sq(y/ry));
}
struct Pixel {unsigned char r,g,b;};
inline V rgb(Pixel p){return {double(p.r),double(p.g),double(p.b)};}
inline unsigned char channel(double c){return (unsigned char)clamp(c+.5,0,255);}
inline Pixel pack(V c){return {channel(c.x),channel(c.y),channel(c.z)};}
static Pixel source[H*W],expression[S*S],out[H*W];
static float zBuffer[W*H];
void decode(const char* path,Pixel* p,int count){
    FILE* f=fopen(path,"rb");
    if(!f||fread(p,sizeof(Pixel),count,f)!=(size_t)count||fgetc(f)!=EOF){
        fprintf(stderr,"Bad RGB input: %s\n",path);exit(2);
    }
    fclose(f);
}
inline V sample(const Pixel* tex,int stride,double u,double v){
    int x=int(u), y=int(v);
    const Pixel* p=tex+stride*y+x;
    return mix(mix(rgb(p[0]),rgb(p[1]),u-x),mix(rgb(p[stride]),rgb(p[stride+1]),u-x),v-y);
}
// Catmull-Rom reconstruction keeps hair and skin detail at sub-pixel offsets.
inline V cubic(V a,V b,V c,V d,double t){
    return b+((c-a)+((a*2-b*5+c*4-d)+(b*3-a-c*3+d)*t)*t)*(.5*t);
}
inline V row(const Pixel* p,double t){
    return cubic(rgb(p[-1]),rgb(p[0]),rgb(p[1]),rgb(p[2]),t);
}
inline V photo(double u,double v){
    v=clamp(v,0.,H-1.);
    if(v<1||v>=H-2)return sample(source,W,u,clamp(v,0,H-1.001));
    int x=int(u),y=int(v); double dx=u-x;
    const Pixel* p=source+y*W+x;
    return cubic(row(p-W,dx),row(p,dx),row(p+W,dx),row(p+2*W,dx),v-y);
}
struct Pose {
    double breath, shift, rise, jaw, smile, blink, lookX, lookY, brow;
    double sy,cy,sp,cp,sr,cr;
    explicit Pose(int frame){
        double t=9.*frame/(N-1), gate=pulse(0,.84,8.24,9,t);
        // Two different respiratory cycles, with a shorter inhale.
        breath=.92*pulse(0,1.68,1.80,4.40,t)+pulse(4.43,6.04,6.18,9,t);
        double first=pulse(.24,2.48,2.56,5.94,t);
        double second=pulse(3.94,6.45,6.55,8.93,t);
        double focus=pulse(2.95,3.64,3.74,5.01,t);
        double yaw=rad*(.86*first-.71*second+.14*focus);
        double pitch=rad*(.57*focus-.42*breath+.20*second);
        double roll=rad*(-.38*first+.30*second-.10*focus);
        sy=sin(yaw);cy=cos(yaw);sp=sin(pitch);cp=cos(pitch);sr=sin(roll);cr=cos(roll);
        shift=.85*first-1.06*second;
        rise=-1.21*breath+.58*focus;
        jaw=pulse(.58,1.31,7.85,8.66,t);
        smile=.90*pulse(1.36,2.72,2.99,4.78,t)+.61*pulse(5.67,6.52,6.77,8.28,t);
        blink=pulse(3.211,3.313,3.339,3.517,t);
        // Conjugate fixation adjustments, counter-rotating against head turns.
        lookX=-44*sy+gate*(1.27*pulse(1.72,1.826,2.44,2.56,t)
                 -1.04*pulse(3.31,3.46,4.09,4.245,t)-1.63*pulse(5.46,5.58,6.55,6.675,t));
        lookY=-44*sp+.48*pulse(1.73,1.83,2.44,2.57,t)+.75*pulse(5.46,5.58,6.56,6.67,t);
        brow=.74*first-.31*focus+.28*second;
    }
    V rotate(V p)const{
        V q={cy*p.x+sy*p.z,p.y,cy*p.z-sy*p.x};
        V r={q.x,cp*q.y+sp*q.z,cp*q.z-sp*q.y};
        return {cr*r.x-sr*r.y,sr*r.x+cr*r.y,r.z};
    }
};
struct Camera {
    double f,cx,cy;
    V unproject(double x,double y,double z)const{
        return {(x-cx)*(f-z)/f,(y-cy)*(f-z)/f,z};
    }
    V project(V q)const{
        double iw=1./(f-q.z);
        return {cx+q.x*f*iw,cy+q.y*f*iw,iw};
    }
};
constexpr Camera camera={2550,946,333};
struct Vertex {V pos; double u,v,light;};
struct Control {
    V rest, thorax, lift, lip, frontalis;
    double skull, subject, u,v,shade;
    Control()=default;
    void fit(double x,double y){
        u=x;v=y;
        double X=x-946,Y=y-332;
        double faceX=X+.04*Y;
        // Profile of the cranium, ears, jaw and neck in this particular view.
        double width=238-65*smooth(335,558,y)-52*smooth(543,639,y);
        double headEdge=width+12+18*bell(X,Y,360,140);
        double chin=636-102*sq(clamp(faceX/153.,-1,1));
        double h=smooth(headEdge+30,headEdge,fabs(faceX))*smooth(chin+46,chin+3,y);
        double collar=smooth(192,160,fabs(X))*smooth(438,513,y);
        double shirt=smooth(670-.35*fabs(X)-66,670-.35*fabs(X)-20,y)
                    *smooth(540,484,fabs(X));
        subject=1-(1-h)*(1-collar)*(1-shirt);
        skull=subject*smooth(chin+91,chin-4,y);
        // Analytic facial relief. The lamp is part of the same UV surface, no raised rim.
        double box=sq(faceX/(238-51*smooth(395,610,y)))+sq((y-287)/372);
        double z=43+170*sqrt(clamp(1-box,0.017,1.));
        z+=37*bell(X+4,y-410,38,64)+21*bell(X+5,y-354,24,79);
        z-=16*bell(fabs(X)-83,y-332+.05*X,49,26);
        z+=12*bell(fabs(X)-99,y-397,57,57)+11*bell(X,y-501,85,43);
        z+=23*bell(X-2,y-586,73,60)+8*bell(fabs(X)-79,y-300,56,26);
        double torsoZ=76+17*bell(X,y-638,123,100)+66*smooth(641,794,y);
        rest=camera.unproject(x,y,lerp(-1500.,lerp(torsoZ,z,skull),subject));
        // Vertical and lateral expansion about the sternum; jaw hinges behind the cheeks.
        double shoulder=subject*smooth(510,708,y)*smooth(765,721,y);
        thorax=V{X*.0035,-2.1-1.22*bell(fabs(X)-258,y-711,180,122),4.1}*shoulder;
        lift=V{.25,-4.65,1.38}*(h*bell(X,y-567,105,76)*smooth(510,553,y));
        lip=V{X*.017,-1.82,.62}*bell(fabs(X)-73,y-493+.047*X,51,37)
            +V{0,-.92,.9}*bell(fabs(X)-98,y-408,55,47)
            +V{0,-.64,.31}*bell(fabs(X)-92,y-350+.046*X,39,11);
        frontalis=V{0,-1.31,.5}*bell(fabs(X)-81,y-295+.046*X,54,24);
        shade=skull*clamp(faceX/190.,-1,1);
    }
    Vertex animate(const Pose& p)const{
        constexpr V pivot={0,46,43};
        V head=p.rotate(rest-pivot)+pivot+V{p.shift,p.rise,.87*p.breath};
        V world=mix(rest,head,skull)+thorax*p.breath+lift*p.jaw+lip*p.smile+frontalis*p.brow;
        V screen=camera.project(world);
        return {screen,u*screen.z,v*screen.z,1.+shade*p.sy*.52};
    }
};

// Sample the iris by counter-rotating the viewing ray on the globe, keeping
// the canthi fixed. The lid is a separate occluding surface; never squash the iris.
V eye(double x,double y,V base,const Pose& p,bool right){
    double cx=right?1022.6:856.8, cy=right?326.2:334.2;
    double u=(x-cx)/(right?38.5:37.5);
    double b=p.blink;
    if(fabs(u)>1.39)return base;
    double k=clamp(u,-1,1);
    double bend=1-sq(k);
    double corners=cy+(right?6.6:6.8)+(right?-2.5:-1.3)*k;
    double top=corners-(right?14.6:14.3)*bend;
    double bottom=corners+2.1*bend;
    double shut=corners+.25*bend;
    double aperture=smooth(1.03,.76,fabs(u))*smooth(top-1,top+2,y)*smooth(bottom+1,bottom-2,y);
    if(aperture>0){
        double dx=x-cx,dy=y-cy,z=sqrt(clamp(44*44-dx*dx-dy*dy,0,44*44));
        double motion=aperture*smooth(29,16,fabs(dx));
        base=mix(base,photo(x-p.lookX*z/44,y-p.lookY*z/44),motion);
    }
    if(b<=0||y<top-17||y>bottom+15)return base;
    double lid=lerp(top,shut,b);
    double lower=lerp(bottom,shut,b);
    double dist=y-lid;
    // Upper lid rolls over a convex globe. Match the closed lash line
    // on the generated atlas at the inner/outer corners and central apex.
    double atlasX=(right?821:482)+(right?82:86)*u;
    double seam=(right?518:524)-(right?10:11)*sq(k)+(right?2:-4)*k;
    double atlasY=seam+dist*(1.98-.27*(1-b));
    V skin=sample(expression,S,atlasX,atlasY);
    skin=right? skin*0.86+V{2,-1,3} : skin*0.85+V{-1,0,4};
    double alpha=smooth(1.34,.86,fabs(u))*smooth(top-15,top-3,y)*smooth(lower+13,lower+2,y);
    double rim=smooth(3.2,.25,dist);
    double fill=lerp(rim,1.,smooth(.62,.97,b));
    alpha*=smooth(.0,.26,b)*fill;
    if(b<.91 && dist>0)
        base=base*(1.-.16*smooth(0,.42,b)*smooth(.91,.6,b)*smooth(6,0,dist));
    skin=skin*(1.-.31*smooth(.0,.29,b)*smooth(.93,.65,b)*exp(-sq(dist/1.64)));
    return mix(base,skin,alpha);
}

// The upper and lower lips travel independently over the fixed teeth. The closed
// material only takes over after contact, so no duplicate lip line fades through.
V mouth(double x,double y,V base,double close){
    double u=(x-946.5)/75.0;
    if(fabs(u)>1.26 || close==0)return base;
    double q=clamp(u,-1,1);
    double seam=508.2-3.2*q-9.1*sq(q);
    double upper=502.9-3.1*q-3.45*sq(q);
    double gap=12.6*clamp(1.-sq(q/.89));
    double lower=upper+gap;
    double a=lerp(upper,seam,close), b=lerp(lower,seam,close);
    double d=y-seam, weight=smooth(1.22,.9,fabs(u))*smooth(43.,24.,fabs(d));
    if(weight<=0)return base;
    double band=smooth(.96,.68,fabs(u));
    double upperV=y-(a-upper)*smooth(upper-26,upper,y)*band;
    double lowerV=y-(b-lower)*smooth(lower+33,lower,y)*band;
    V c=mix(base,photo(x,upperV),smooth(a+1,a-1,y));
    c=mix(c,photo(x,lowerV),smooth(b-1,b+1,y));
    double atlasX=660+147*u;
    double atlasY=842-4*q-13*sq(q)+d*1.96;
    V closed=sample(expression,S,atlasX,atlasY)*.91+V{0,-6,-1};
    double material=smooth(.68,1.,close)*smooth(37,18,fabs(d))*smooth(1.15,.80,fabs(u));
    return mix(base,mix(c,closed,material),weight);
}
Pixel surface(double u,double v,double light,const Pose& p){
    V color=photo(u,v);
    if(v>296 && v<367 && u>800 && u<1080)
        color=eye(u,v,color,p,u>942);
    if(v>450 && v<559 && u>847 && u<1046)
        color=mouth(u,v,color,p.jaw);
    return pack(color*light);
}
// Screen-space barycentrics with reciprocal-depth interpolation. A continuous
// grid extends beyond the silhouette, into the flat background plane.
void raster(Vertex a,Vertex b,Vertex c,const Pose& p){
    V s=b.pos-a.pos, t=c.pos-a.pos;
    double det=s.x*t.y-s.y*t.x;
    if(det<=1.e-9)return;
    int xmin=(int)ceil(fmin(a.pos.x,fmin(b.pos.x,c.pos.x)));
    int xmax=(int)floor(fmax(a.pos.x,fmax(b.pos.x,c.pos.x)));
    int ymin=(int)ceil(fmin(a.pos.y,fmin(b.pos.y,c.pos.y)));
    int ymax=(int)floor(fmax(a.pos.y,fmax(b.pos.y,c.pos.y)));
    if(ymin<0)ymin=0;
    if(ymax>=H)ymax=H-1;
    for(int y=ymin;y<=ymax;++y){
        double dy=y-a.pos.y;
        for(int x=xmin;x<=xmax;++x){
            double dx=x-a.pos.x;
            double i=(dx*t.y-dy*t.x)/det, j=(s.x*dy-s.y*dx)/det, k=1-i-j;
            if(i< -1e-7 || j< -1e-7 || k< -1e-7)continue;
            int id=y*W+x;
            double iw=a.pos.z+i*s.z+j*t.z;
            if(iw<=zBuffer[id])continue;
            zBuffer[id]=(float)iw;
            double u=(k*a.u+i*b.u+j*c.u)/iw,v=(k*a.v+i*b.v+j*c.v)/iw;
            out[id]=surface(u,v,k*a.light+i*b.light+j*c.light,p);
        }
    }
}
constexpr int step=4, cols=281, rows=201;
static Control mesh[rows][cols];
static Vertex screen[rows][cols];
void render(int frame){
    memcpy(out,source,sizeof out);
    if(frame==0||frame==N-1)return;
    memset(zBuffer,0,sizeof zBuffer);
    Pose p(frame);
    for(int y=0;y<rows;y++){
        for(int x=0;x<cols;x++){
            auto& d=screen[y][x];
            d=mesh[y][x].animate(p);
            if(x && y){
                auto a=screen[y-1][x-1],b=screen[y-1][x],c=screen[y][x-1];
                if(a.pos.x<644 && b.pos.y<380)continue;
                if(a.pos.x>1234 && b.pos.y<380)continue;
                raster(a,b,d,p);
                raster(a,d,c,p);
            }
        }
    }
}
int main(int argc,char** argv){
    if(argc<3){fprintf(stderr,"idle source.rgb expression.rgb [first [last]]\n");return 2;}
#ifdef _WIN32
    _setmode(_fileno(stdout),_O_BINARY);
#endif
    decode(argv[1],source,W*H);
    decode(argv[2],expression,S*S);
    for(int y=0;y<rows;y++)
        for(int x=0;x<cols;x++)mesh[y][x].fit(386+step*x,-16+step*y);
    int first=argc>3?atoi(argv[3]):0, last=argc>4?atoi(argv[4]):N-1;
    if(first<0||last>=N||last<first)return 2;
    for(int f=first;f<=last;f++){
        render(f);
        if(fwrite(out,1,sizeof out,stdout)!=sizeof out)return 1;
    }
    return fflush(stdout)!=0;
}
