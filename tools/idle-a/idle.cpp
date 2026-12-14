// Portraits W and A-I. Camera units are pixel distances on the source portrait's focal plane.
// RGB24 in/out; no graphics runtime or dependencies in the web client.
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#ifdef _WIN32
#include <io.h>
#include <fcntl.h>
#endif

constexpr int W=1920, H=768, S=1254;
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
static Pixel source[H*W],expression[S*S],warm[S*S],reading[S*S],out[H*W];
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
    v=clamp(v,0.,H-1.001);
    if(v>H-2)return sample(source,W,u,v);
    if(v<1)return sample(source,W,u,v);
    int x=int(u),y=int(v); double dx=u-x;
    const Pixel* p=source+y*W+x;
    return cubic(row(p-W,dx),row(p,dx),row(p+W,dx),row(p+2*W,dx),v-y);
}
#include "pose.h"
#include "hair.h"
#include "indicator.h"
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
    V rest, thorax, lift, lip, frontalis, weight, corrugator;
    Hair hair;
    double skull, subject, u,v,shade, cheek, fabric, throat, catchLight;
    void fit(double x,double y){
        u=x;v=y;
        hair.fit(x,y);
        double X=x-946,Y=y-332;
        double faceX=X+.04*Y;
        // Keep all the hair including flyaways on the head surface. Beyond the
        // silhouette the last row of vertices feathers into an immobile sky.
        double width=243-68*smooth(396,543,y);
        double chin=638-96*sq(clamp(faceX/144.,-1,1));
        double head=smooth(width+81,width+5,fabs(faceX))*smooth(chin+108,chin-4,y);
        double collar=smooth(211,157,fabs(X))*smooth(429,519,y);
        double shirt=smooth(648-.35*fabs(X)-60,648-.35*fabs(X)+10,y)
                    *smooth(613,528,fabs(X));
        subject=1-(1-head)*(1-collar)*(1-shirt);
        skull=head;
        // Relief in front of the ear axis. A soft positive part avoids a sharp
        // derivative in depth at the temple as the cranium turns.
        double box=sq(faceX/(241-45*smooth(420,615,y)))+sq((y-290)/378);
        double rim=1-box;
        double z=39+171*sqrt(.5*(rim+sqrt(sq(rim)+.012)));
        z+=34*bell(X+4,y-410,38,64)+21*bell(X+5,y-354,24,79);
        z-=16*bell(fabs(X)-83,y-332+.05*X,49,26);
        z+=12*bell(fabs(X)-99,y-397,57,57)+11*bell(X,y-501,85,43);
        z+=25*bell(X-2,y-586,73,60)+8*bell(fabs(X)-79,y-300,56,26);
        z+=21*bell(X,y-94,165,75);
        double torsoZ=76+17*bell(X,y-638,123,100)+66*smooth(641,794,y);
        rest=camera.unproject(x,y,lerp(58.,lerp(torsoZ,z,skull),subject));
        // Ribs rotate up and out. The collar and shirt continue below the
        // frame, with less expansion in the lower sternum and more at the deltoid.
        double clavicle=bell(fabs(X)-265,y-692,150,116);
        fabric=subject*smooth(499,649,y)*(1-skull);
        double neck=subject*(1-skull);
        double expansion=neck*(.78+.22*smooth(504,682,y));
        thorax=V{X*.013,-11.2-5.42*clavicle,16.8}*expansion;
        weight=V{5.8,-X*.024,-X*.027}*neck;
        lift=V{.31,-5.65,1.94}*(head*bell(X,y-567,105,76)*smooth(515,556,y));
        // Zygomatic contraction lifts the corners, cheeks, and lower eyelids.
        cheek=bell(fabs(X)-108,y-414+.055*X,63,59);
        lip=V{X*.061,-5.19,2.3}*bell(fabs(X)-76,y-496+.047*X,46,32)
            +V{X*.018,-4.2,3.6}*cheek
            +V{0,-1.57,.9}*bell(fabs(X)-91,y-350+.046*X,43,12)
            +V{0,-1.28,.51}*bell(X,y-508,59,28);
        frontalis=V{0,-3.81,1.1}*bell(fabs(X)-81,y-295+.046*X,54,24);
        corrugator=V{-X*.103,-4.64,1.4}*bell(fabs(X)-51,y-302+.046*X,33,21)
                   +V{0,1.52,.52}*bell(fabs(X)-110,y-302,35,23)
                   +V{0,3.57,-.42}*bell(fabs(X)-73,y-501+.037*X,46,29);
        shade=skull*clamp(faceX/190.,-1,1);
        throat=bell(X-8,y-619,105,54);
        catchLight=bell(X-128,y-231,65,95)+.78*bell(X-26,y-403,28,50);
    }
    Vertex animate(const Pose& p)const{
        constexpr V pivot={0,46,43};
        V head=p.rotate(rest-pivot)+pivot+V{p.shift,p.rise,p.forward};
        V world=mix(rest,head,skull)+thorax*p.breath+weight*p.twist
              +lift*p.jaw+lip*p.smile+frontalis*(p.brow-.26*p.blink);
        world=world+hair.offset(p.phase,p.clip);
        world=world+corrugator*p.concern;
        world.y+=fabric*4.25*p.settle;
        V screen=camera.project(world);
        // The portrait crops the very tips of the hair and the shirt.
        // Absorb downward excursions above the crown and upward ones
        // below the collar. Keep the original border rows in the frame.
        if(screen.y>v && v<76)screen.y=lerp(v,screen.y,smooth(0,76,v));
        if(v>689)screen.y=lerp(screen.y,v,smooth(689,765,v));
        // Approximate change of incident light as the head rotates under the
        // window key, and contact shadow at the throat during the greeting.
        double light=1.+skull*p.sy*.28+shade*p.sy*.32+catchLight*(p.sy*.87-p.sp*.53)
               +hair.gloss(p.phase,p.clip)+cheek*.021*p.smile
               +fabric*.016*p.breath-throat*(p.sp*1.33+p.forward*.0013);
        return {screen,u*screen.z,v*screen.z,light};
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
        double tx=dx-p.lookX*z/44, ty=dy-lerp(p.lookY,5.8,p.read)*z/44;
        // Prevent sampling lashes when the iris travels towards a canthus.
        // Carry the lit iris and corneal glint into the new aperture. Where
        // they vacate it, extend the sclera from the same side of the eye.
        double edge=clamp(tx/38.,-1.,1.);
        double line=cy+(right?6.6:6.8)+(right?-2.5:-1.3)*edge;
        double sy=clamp(cy+ty,line-13.6*(1-edge*edge),line+1.1*(1-edge*edge));
        double motion=smooth(34.,24.,fabs(dx))*aperture;
        V moving=photo(cx+tx,lerp(cy+ty,sy,smooth(.29,1.53,hypot(p.lookX,p.lookY))));
        if(fabs(p.lookX)>2.){
            double sclera=smooth(14.2,17.3,fabs(tx))*smooth(25,18,fabs(dx));
            double side=tx<0?-1.:1.;
            double scleraX=side*(19.7+1.8*sin(.15*dx+.13*dy));
            V white=photo(cx+scleraX,cy+2.5+2.4*tanh((dy-1.)*.29));
            V mid=photo(cx+side*21.8,cy+2.);
            white=mix(mid,white,.43)*(.74+.29*smooth(top,top+7,y)-.06*smooth(bottom-3,bottom,y));
            moving=mix(moving,white,sclera*smooth(2,6,fabs(p.lookX)));
        }
        base=mix(base,moving,motion);
    }
    if(p.read>0 && y>cy-22 && y<cy+32){
        // Register both lower lids at the canthi. Separate the exposed iris
        // from the surrounding skin so short reading saccades don't move lashes.
        double dv=y-cy;
        double slide=smooth(-1,3,dv)*smooth(13,9,dv)*smooth(.95,.54,fabs(u));
        double ax=(right?813.:491.)+u*(right?73.:76.)-1.95*p.lookX*slide;
        double travel=(1-p.read)*6.8*bend;
        double ay=(right?540.:546.)+2.46*(dv+travel-6.4)+u*(right?1.7:-1.1);
        V atlas=sample(reading,S,ax,ay);
        double weight=smooth(1.28,.87,fabs(u))*smooth(-22,-9,dv)*smooth(31,15,dv);
        V lids=atlas*.91+V{2.,2.,4.};
        double leading=smooth(4.,-1.,dv+travel)*smooth(0.,.45,p.read);
        base=mix(base,lids,weight*fmax(leading,smooth(.12,.94,p.read)));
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
V surfaceDetail(double x,double y,V base,const Pose& p){
    if(p.warmth>0){
        // Photographed smile reference registered at the outer canthi and
        // upper cheek. Keep the original eyes, use only fine smile creases.
        bool right=x>946;
        double u=x-(right?1023:857),v=y-(right?326:334);
        double side=right?1:-1;
        double edge=smooth(8,25,v)*smooth(69,41,v)*smooth(81,32,fabs(u));
        edge+=.68*smooth(39,53,side*u)*smooth(88,57,side*u)*bell(0,v,1,19);
        if(edge>0){
            V detail=sample(warm,S,(right?833:464)+2.26*u,(right?475:487)+2.26*v);
            base=mix(base,detail*.90+V{0,-4,2},p.warmth*clamp(edge)*.54);
        }
    }
    if(x>800 && x<1080 && y>296 && y<367)
        base=eye(x,y,base,p,x>942);
    if(x>847 && x<1046 && y>450 && y<559)
        base=mouth(x,y,base,p.jaw);
    // A soft lip seal for concentration, blended only after the teeth clear.
    if(p.neutral>0 && y>455 && y<557 && x>844 && x<1048){
        double u=(x-946.5)/75.,q=clamp(u,-1,1);
        double d=y-(508.2-3.2*q-9.1*sq(q));
        double weight=smooth(1.22,.89,fabs(u))*smooth(36,17,fabs(d));
        V matte=sample(reading,S,662+137*u,874-1.9*q-19*sq(q)+d*1.95);
        base=mix(base,matte*.91+V{0,-3,1},.84*p.neutral*weight*smooth(.84,1,p.jaw));
    }
    if(p.concern>0 && y>253 && y<327)
        base=base*(1.-.067*p.concern*bell(fabs(x-937)-12,y-292,5,16));
    if(p.warmth>0 && y>410 && y<571 && x>808 && x<1088){
        double u=(x-946.5)/75.;
        double q=clamp(u,-1,1);
        double d=y-(508.2-3.2*q-9.1*sq(q));
        // New dimples are attached to the laughing muscle, not the camera.
        double side=bell(fabs(u)-1.29,d+19,.26,34);
        double lips=smooth(1.26,.87,fabs(u))*smooth(44,15,fabs(d));
        double amount=p.warmth*clamp(side*.77+lips*.82);
        double seam=859-4*q-24*sq(q);
        V texture=sample(warm,S,660+175*u,seam+d*2.28);
        base=mix(base,texture*.92+V{0,-6,1},amount);
    }
    if(p.lamp && x>764 && x<846 && y>165 && y<250){
        double glow=bell(x-805,y-207,18,24)*p.lamp;
        base=base+V{29,69,86}*glow;
    }
    if(x<850 && y<253 && p.clip>=6)base=indicator(x,y,base,p);
    return base;
}
Pixel surface(double u,double v,double light,const Pose& p){
    V color=photo(u,v);
    if(u>762 && u<1118 && v>160 && v<573)color=surfaceDetail(u,v,color,p);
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
constexpr int step=4, cols=325, rows=217;
static Control mesh[rows][cols];
static Vertex screen[rows][cols];
void render(int frame,int id,int N){
    memcpy(out,source,sizeof out);
    Pose p(frame,id);
    if(frame==0||frame==N-1){
        // Processing clips chain on amber. All other boundary pixels are
        // exactly the same source RGBs before video compression.
        if(p.amber>0)
            for(int y=170;y<246;y++)for(int x=770;x<841;x++)
                out[y*W+x]=pack(indicator(x,y,rgb(source[y*W+x]),p));
        return;
    }
    memset(zBuffer,0,sizeof zBuffer);
    for(int y=0;y<rows;y++){
        for(int x=0;x<cols;x++){
            auto& d=screen[y][x];
            d=mesh[y][x].animate(p);
            if(x && y){
                auto a=screen[y-1][x-1],b=screen[y-1][x],c=screen[y][x-1];
                if(y<109 && (x<67||x>258))continue;
                raster(a,b,d,p);
                raster(a,d,c,p);
            }
        }
    }
}
// Export the performance before projection for comparison with later takes.
int curves(){
    puts("clip,frame,seconds,yaw_deg,pitch_deg,roll_deg,shift,rise,forward,breath,twist,settle,jaw,smile,warmth,blink,look_x,look_y,read,brow,concern,neutral,blue_boost,amber,red,power");
    for(int i=0;i<int(sizeof duration/sizeof *duration);i++){
        for(int frame=0;frame<duration[i]*30;frame++){
            Pose p(frame,i);
            double samples[]={frame/30.,asin(p.sy)/rad,asin(p.sp)/rad,asin(p.sr)/rad,
                p.shift,p.rise,p.forward,p.breath,p.twist,p.settle,p.jaw,p.smile,
                p.warmth,p.blink,p.lookX,p.lookY,p.read,p.brow,p.concern,p.neutral,
                p.lamp,p.amber,p.red,p.power};
            printf("%c,%d","WABCDEFGHI"[i],frame);
            for(double value:samples)printf(",%.6f",value);
            putchar('\n');
        }
    }
    return fflush(stdout)!=0;
}
int main(int argc,char** argv){
    if(argc==2&&!strcmp(argv[1],"--curves"))return curves();
    if(argc<6){fprintf(stderr,"idle source.rgb expression.rgb smile.rgb read.rgb id [first [last]]\n");return 2;}
#ifdef _WIN32
    _setmode(_fileno(stdout),_O_BINARY);
#endif
    decode(argv[1],source,W*H);
    decode(argv[2],expression,S*S);
    decode(argv[3],warm,S*S);
    decode(argv[4],reading,S*S);
    int id=atoi(argv[5]);
    if(id<0||id>=int(sizeof duration/sizeof *duration))return 2;
    int N=duration[id]*30;
    for(int y=0;y<rows;y++)
        for(int x=0;x<cols;x++)mesh[y][x].fit(298+step*x,-40+step*y);
    int first=argc>6?atoi(argv[6]):0, last=argc>7?atoi(argv[7]):N-1;
    if(first<0||last>=N||last<first)return 2;
    for(int f=first;f<=last;f++){
        render(f,id,N);
        if(fwrite(out,1,sizeof out,stdout)!=sizeof out)return 1;
    }
    return fflush(stdout)!=0;
}


