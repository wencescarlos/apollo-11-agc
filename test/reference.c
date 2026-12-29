/* Traza de referencia: ejecuta yaAGC y vuelca un hash FNV del estado cada BLOCK ciclos.
   Uso: reference rope.bin ciclos bloque [teclas: ciclo:codigo ...] */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include "yaAGC.h"
#include "agc_engine.h"
void ChannelOutput(agc_t *S,int c,int v){ if(c==7) S->InputChannel[7]=S->OutputChannel7=(v&0160); }
int ChannelInput(agc_t *S){return 0;}
void ChannelRoutine(agc_t *S){}
void ShiftToDeda(agc_t *S,int d){}
void RequestRadarData(agc_t *S){}
void BacktraceAdd(agc_t *S,int c){}
void UnblockSocket(int fd){}
extern int DedaMonitor,DedaAddress,DebugDsky,InhibitAlarms,ShowAlarms; extern uint64_t DedaWhen;
#include "agc_engine.c"
int DedaMonitor,DedaAddress,DebugDsky,InhibitAlarms,ShowAlarms,DedaQuiet; uint64_t DedaWhen;
static agc_t S;
int main(int n,char**a){
  FILE*f=fopen(a[1],"rb"); static unsigned char b[73728]; fread(b,1,73728,f);
  for(int i=0;i<36;i++){int k=i<2?i+2:i<4?i-2:i; for(int j=0;j<1024;j++) S.Fixed[k][j]=(b[2*(i*1024+j)]*256+b[2*(i*1024+j)+1])>>1;}
  S.InputChannel[030]=037777; S.InputChannel[031]=S.InputChannel[032]=S.InputChannel[033]=077777;
  S.Erasable[0][RegZ]=04000; S.AllowInterrupt=1; S.DownruptTimeValid=1;
  long N=atol(a[2]),B=atol(a[3]);
  for(long c=0;c<N;c++){
    for(int i=4;i<n;i++){long t;int k; sscanf(a[i],"%ld:%d",&t,&k); if(t==c){WriteIO(&S,015,k);S.InterruptRequests[5]=1;}}
    agc_engine(&S);
    if((c+1)%B==0){uint32_t h=2166136261u;
      for(int k=0;k<2048;k++){h=(h^((uint16_t)S.Erasable[k>>8][k&255]))*16777619u;}
      for(int k=3;k<64;k++){h=(h^((uint16_t)S.InputChannel[k]&077777))*16777619u;}
      printf("%ld %08x %05o %06o\n",c+1,h,(unsigned)(S.Erasable[0][RegZ]&07777),(unsigned)(uint16_t)S.Erasable[0][0]);}
  }
}
