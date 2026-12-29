#include <stdio.h>
#include <stdlib.h>
#include <stdint.h>
#include <string.h>
#include "aea_engine.h"
ags_t S; static uint32_t h=0; 
void ChannelOutputAGS(ags_t*s,int t,int d){h=h*31+t*7+d;if(t==040){/* registro DEDA */ if(!(d&010)){s->OutputPorts[IO_ODISCRETES]|=010;}}}
int ChannelInputAGS(ags_t*s){return 0;}
int main(int c,char**v){uint32_t r=12345;long n=atol(v[2]);int every=atoi(v[3]);
 if(aea_engine_init(&S,v[1],0))return 1; 
 for(long k=0;k<n;k++){int pc=S.ProgramCounter;aea_engine(&S);
  if(k%97==0){r=r*1103515245u+12345u;int p=(r>>16)%6;int q=((r>>8)%59)-29;S.InputPorts[IO_6002+p]=(S.InputPorts[IO_6002+p]+(32+q)*0100)&0377700;}
  if(k%5003==0){r=r*1103515245u+12345u;S.InputPorts[IO_2001+(r>>16)%3]=(r>>5)&0377774;}
  if(k%40009==0){r=r*1103515245u+12345u;S.InputPorts[IO_2020]=0377777&~(((r>>12)&077)<<9);}
  if(k%every==0)printf("%ld %o %o %o %o %d %d %llu %u\n",k,S.ProgramCounter,S.Accumulator&0777777,S.Quotient&0777777,S.Index,S.Overflow,S.Halt,(unsigned long long)S.CycleCounter,h);}
 uint32_t m=0;for(int i=0;i<4096;i++)m=m*31+S.Memory[i];printf("MEM %u\n",m);}
