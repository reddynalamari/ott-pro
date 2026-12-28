// Original silent short. Pipe raw frames to ffmpeg as described in README.
#include <cmath>
#include <algorithm>
#include <cstdio>
#include <cstdint>
using namespace std;
constexpr int W=1280,H=720;
unsigned char pixels[H][W][3];
double sat(double x){return clamp(x,0.,1.);}
double hash1(int x){uint32_t n=x*7541u; n=(n^(n>>16))*0x7feb352du;n=(n^(n>>15))*0x846ca68bu;return (n^(n>>16))/4294967296.;}
double noise(double x){
    int j=floor(x);double f=x-j;f=f*f*(3-2*f);
    return hash1(j)*(1-f)+hash1(j+1)*f;
}
struct C { double r,g,b;
    C operator+(C o){return {r+o.r,g+o.g,b+o.b};}
    C operator*(double a){return {r*a,g*a,b*a};}
};
C mix(C a,C b,double w){return a*(1-sat(w))+b*sat(w);}
int main(){
 for(int frame=0;frame<720;frame++){
    double t=frame/719.,s=.5-.5*cos(t*3.1415926), cx=.72-.22*s,cy=.26+.44*s;
    for(int x=0;x<W;x++){
        double u=x/(double)W, heights[6];
        for(int k=0;k<6;k++){
            double h=0, p=(u+13*k+s*.04*(1+k*k*.52))*3.7;
            for(int i=0;i<9;i++){h+=(noise(p)-.5)*pow(.52,i);p=p*2.11+6;}
            heights[k]=.5+.081*k+.22*h+.06*cos(8*u+s*(k+1)+k);
        }
        double dx=(u-cx)*W/H;
        for(int y=0;y<H;y++){
            double v=y/(double)H,dy=v-cy,r=sqrt(dx*dx+dy*dy);
            C sky=mix({25,17,65},{7,10,34},s);
            C glow=mix({255,138,82},{100,68,157},s);
            C c=mix(sky,glow,pow(sat(v/.67),1.18));
            c=c+C{105,60,19}*exp(-4*r);
            if(r<.142)c=mix({255,245,171},{255,118,86},.5+dy*3.5);
            double star=hash1(y*W+x);
            if(star>.99934 && r>.15)c=c+C{215,220,255}*((.45+.5*s)*sat(1-1.8*v)*(.64+.32*sin(star*144140+frame*.068)));
            for(int k=0;k<6;k++){
                if(v>=heights[k]){
                    C base=mix({149,64,116},{8,8,29},pow(k/5.,.63));
                    c=base*(1-.48*s)+C{107,46,29}*(exp(-5*r)*(1-k/5.))+C{54,39,79}*(sat((v-heights[k])*6)*(1-k/5.));
                }
            }
            double f=sat(min(t,1.-t)*16)*(.97-.28*(u-.5)*(u-.5));
            auto p=pixels[y][x]; double d=hash1(x+W*y)-.5;
            p[0]=clamp(c.r*f+d,0.,255.);p[1]=clamp(c.g*f+d,0.,255.);p[2]=clamp(c.b*f+d,0.,255.);
        }
    }
    fwrite(pixels,1,sizeof(pixels),stdout);
 }
}
