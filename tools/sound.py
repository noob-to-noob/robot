import numpy as np
from scipy.signal import butter,sosfilt,fftconvolve
from scipy.io import wavfile
SR=48000; D=15.0; N=int(SR*D); rng=np.random.default_rng(4); t=np.arange(N)/SR
L=np.zeros(N); R=np.zeros(N); WL=np.zeros(N); WR=np.zeros(N)
def filt(x,kind,f,o=2): return sosfilt(butter(o,np.array(f)/(SR/2),kind,output='sos'),x)
def add(x,at,g=1,pan=0,wet=.25):
    i=int(at*SR); 
    if i<0: x=x[-i:]; i=0
    x=x[:max(0,N-i)]*g; a=np.cos((pan+1)*np.pi/4)*1.2; b=np.sin((pan+1)*np.pi/4)*1.2
    L[i:i+len(x)]+=x*a; R[i:i+len(x)]+=x*b; WL[i:i+len(x)]+=x*a*wet; WR[i:i+len(x)]+=x*b*wet
T=lambda d:np.arange(int(d*SR))/SR
nz=lambda d:rng.standard_normal(int(d*SR))
env=lambda d,a,r:np.minimum(1,T(d)/a)*np.exp(-np.maximum(0,T(d)-a)/r)
interp=lambda k,v:np.interp(t,k,v)

n=rng.standard_normal(N); lo=filt(n,'low',140); mid=filt(n,'band',[180,900]); hi=filt(n,'band',[1200,5200])
f0=interp([0,1.5,1.75,2.2,2.21,3.9,4.33,4.4,7.5,8.1],[78,82,50,44,68,76,104,58,74,40]); ph=2*np.pi*np.cumsum(f0)/SR
growl=np.tanh(2.2*(np.sin(ph)+.6*np.sin(2.01*ph+1)+.4*np.sin(3.02*ph)))
lv=interp([0,.4,1.2,1.52,1.64,1.9,2.18,2.21,3.2,3.9,4.33,4.36,4.6,5.4,7.3,8.05,8.15],[0,.05,.22,.85,1.25,.75,.22,.5,.55,.7,1.15,.0,.18,.28,.5,.6,0]); br=interp([0,1.4,1.64,2.1,2.3,4.33,4.5,7.5,8.1],[.1,.4,1.3,.3,.4,1.0,.3,.5,.3])
eng=(lo*3.2+mid*.9*br+hi*.5*br*br+growl*.13)*lv; L+=eng*.42; R+=eng*.42; WL+=eng*.06; WR+=eng*.06
# ---- building blocks
def boom(f,d,drop=.35): 
    x=T(d); p=2*np.pi*np.cumsum(f*(drop+(1-drop)*np.exp(-x*7)))/SR; return np.tanh(2.4*np.sin(p)*np.exp(-x*3.4/d*1.4))+filt(nz(d),'low',220)*np.exp(-x*9)*2
def clank(f,d=.7,b=1):
    x=T(d); y=sum(np.sin(2*np.pi*f*r*x+rng.random()*6)*np.exp(-x*(7+4*i))*a for i,(r,a) in enumerate([(1,1),(1.51,.7),(2.33,.6),(2.94,.45),(4.17,.35),(5.43,.25),(6.8,.18)]))
    return y*.35*b+filt(nz(d),'high',1800)*np.exp(-x*60)*.6+np.sin(2*np.pi*70*x)*np.exp(-x*22)*1.1
def servo(a,b,d):
    x=T(d); f=np.interp(x,[0,d*.25,d*.8,d],[a,b,b*.96,a*.8]); p=2*np.pi*np.cumsum(f)/SR; e=np.minimum(1,x/.03)*np.minimum(1,(d-x)/.05); tooth=np.sign(np.sin(p*.125))*.5+.5
    return (np.sin(p)+.5*np.sin(2*p)+.35*np.sin(3.01*p))*e*(.55+.45*tooth)*.3+filt(nz(d),'band',[900,3800])*e*tooth*.16
def hiss(d): return filt(nz(d),'high',2600)*env(d,.015,d/3.5)
def whoosh(d,up=.5): x=T(d); e=np.exp(-((x-d*up)/(d*.2))**2); return (filt(nz(d),'band',[250,1500])*1.3+filt(nz(d),'band',[1500,5000])*.4)*e
def brass(notes,d,g=1):
    x=T(d); y=0
    for f in notes:
        for det in (-.006,0,.0065):
            p=2*np.pi*f*(1+det)*x+rng.random()*6
            for h in range(1,15): y=y+np.sin(h*p)/h*np.minimum(1,np.exp(-h*(.34-.24*np.minimum(1,x/.12)*np.exp(-x/(d*.45)))))
    return np.tanh(y*.22)*np.minimum(1,x/.03)*np.minimum(1,(d-x)/(d*.4))*g
def drum(d=1.1): x=T(d); return np.sin(2*np.pi*np.cumsum(44+80*np.exp(-x*32))/SR)*np.exp(-x*5.5)*1.2+filt(nz(d),'low',900)*np.exp(-x*26)*.9

add(whoosh(1.1),1.12,1.5,0,.3); add(boom(64,1.5),1.60,.55,0,.4); add(whoosh(.7),1.95,.5); add(whoosh(.7,.9),3.7,.9)
# vzhuh
add(boom(80,1.5,.3),4.35,1.6,0,.6); add(filt(nz(1.2),'band',[300,7000])*env(1.2,.003,.2),4.35,1.1,0,.5); add(whoosh(1.0,.25),4.37,1.7,0,.5)
x=T(2.6); add((np.sin(2*np.pi*(190+55*x)*x)+.6*np.sin(2*np.pi*(287+80*x)*x))*np.minimum(1,x/.3)*np.minimum(1,(2.6-x)/.5)*.16*(.6+.4*np.sin(2*np.pi*11*x)),4.5,.8,0,.8)
# zhu-zhu: servos wind up before every blow, then the blow itself
for a,d,f,p in [(4.62,.34,210,-.6),(4.95,.30,260,.6),(5.12,.30,330,-.3),(5.62,.22,240,.5),(6.02,.20,300,-.5),(6.24,.18,360,.4),(6.82,.30,280,0)]: add(servo(f*1.4,f*3.0,d),a,.55,p,.3)
beats=[(5.42,.9,-.4),(5.56,.8,.4),(5.80,1.1,0),(6.02,1.0,-.1),(6.20,1.25,0),(6.38,.95,.6),(6.52,.95,-.6),(6.64,1.05,.6),(6.77,1.05,-.6),(6.88,.9,0),(6.98,1.0,.2),(7.14,.95,0)]
for t0,g,p in beats:
    add(drum(.9),t0,1.15*g,p*.3,.35); add(clank(rng.uniform(105,190),.8,1.3),t0-.01,.75*g,p,.45); add(clank(rng.uniform(300,560),.4),t0+.035,.32*g,-p,.4); add(whoosh(.26,.85),t0-.25,.35,p,.2); add(filt(nz(.3),'band',[500,5000])*env(.3,.002,.05),t0,.5*g,p,.3)
# chikh
x=T(.8); add(filt(nz(.8),'band',[1800,9000])*env(.8,.008,.17)*1.5+filt(nz(.8),'band',[500,1600])*env(.8,.004,.07),7.28,1.25,0,.35); add(boom(70,1.4),7.28,1.3,0,.6); add(clank(88,1.6,2),7.28,1.1,0,.8); add(filt(nz(.25),'high',3000)*np.linspace(0,1,int(.25*SR))**2,7.03,.35)
x=T(.7); add((np.sin(2*np.pi*220*x)+.5*np.sin(2*np.pi*441*x))*np.exp(-x*5)*.4,7.36,.45,0,.7)
# landing and the long scrape
add(whoosh(.75,.92),7.4,1.2); add(boom(56,3.0,.42),8.1,1.8,0,.6); add(clank(82,1.8,2),8.11,1.1,-.2,.8); d=1.35; x=T(d); e=np.minimum(1,x/.03)*(1-x/d)**1.1
add((filt(nz(d),'band',[70,520])*2.2+filt(nz(d),'band',[900,3600])*.55*(.6+.4*np.sin(2*np.pi*23*x)))*e,8.12,1.35,0,.35); add(sum(np.sin(2*np.pi*f*x*(1-.13*x)) for f in (317,474,793,1130))*e*.12*(.5+.5*rng.random(len(x))),8.15,.7,.1,.6)
add(clank(120,1.0,1.4),9.33,.8,.2,.5); add(drum(1.0),9.34,.7)
for i in range(30): add(filt(nz(.12),'band',[300+rng.random()*900,2600])*env(.12,.002,.03),8.4+rng.random()**1.4*2.0,.12+.35*rng.random()**3,rng.uniform(-.9,.9),.3)
# rises, eyes, breath of steam, fists
for a,d,f,p in [(10.15,1.1,95,-.3),(10.25,1.0,130,.35),(10.7,.7,180,0),(12.1,.7,120,-.4),(12.12,.7,140,.4)]: add(servo(f*1.5,f*2.8,d),a,.46,p,.35)
for a in (10.26,10.35,10.46): add(filt(nz(.05),'high',2500)*env(.05,.002,.02),a,.5)
for a,f in [(10.2,120),(10.9,150),(11.33,86),(12.82,140)]: add(clank(f,1.1,1.3),a,.62,rng.uniform(-.4,.4),.5)
add(drum(1.4),11.34,.8); add(filt(nz(.7),'band',[1500,7000])*env(.7,.06,.2),11.25,.6,0,.3)
x=T(.95); p=2*np.pi*np.cumsum(70*(9**(x/.95)))/SR; add((np.sin(p)+.5*np.sin(1.503*p))*(x/.95)**1.6*.6+filt(nz(.95),'band',[1500,6000])*(x/.95)**3*.5,12.25,.7,0,.5); add(whoosh(.36,.9),13.0,1.6)
add(boom(62,1.6,.3),13.35,2.3,0,.7); add(boom(120,1.0,.3),13.35,1.2,0,.5); add(filt(nz(1.6),'band',[80,3000])*env(1.6,.004,.35),13.35,1.6,0,.6); add(clank(74,1.6,2.2),13.36,1.2,0,.8)
for i in range(40): add(filt(nz(.12),'band',[300+rng.random()*900,2600])*env(.12,.002,.03),13.5+rng.random()**1.3*1.1,.15+.4*rng.random()**3,rng.uniform(-.9,.9),.3)
# score
dr=sum(np.sin(2*np.pi*f*t+q)*a for f,q,a in [(36.7,0,1),(73.4,1,.6),(73.9,2,.5),(110.2,3,.28),(146.8,4,.2)]); saw=filt(sum(((f*t)%1-.5) for f in (73.4,73.8,110.1,146.9)),'low',420)
ml=interp([0,1,2.2,4.3,4.36,5.4,7.2,7.9,8.1,9.5,10.6,11.7,13.3,13.34],[0,.35,.55,.75,.3,.7,1.05,.5,.2,.5,.75,.8,1.2,0]); m=(dr*.10+saw*.17)*ml; L+=m; R+=m; WL+=m*.2; WR+=m*.2
Dn=[36.7,73.4,110]
for a,nt,d,g in [(2.2,Dn,1.5,.55),(5.42,[34.6,69.3,103.8],.7,.55),(6.20,[38.9,77.8,116.5],.7,.6),(6.77,[43.7,87.3,130.8],.6,.6),(7.28,Dn+[146.8],1.6,.8),(10.35,Dn+[146.8],2.0,.6),(11.7,[43.7,87.3,130.8,174.6],1.4,.6)]: add(brass(nt,d),a,g,0,.45)
ir=T(2.4); IL=filt(rng.standard_normal(len(ir))*np.exp(-ir*2.9),'low',3800)*.045; IR=filt(rng.standard_normal(len(ir))*np.exp(-ir*2.9),'low',3800)*.045
L+=fftconvolve(WL,IL)[:N]; R+=fftconvolve(WR,IR)[:N]
g=interp([0,4.24,4.28,4.345,4.35,7.20,7.23,7.275,7.28,7.98,8.03,8.095,8.1,13.22,13.27,13.345,13.35,14.3,14.95],[1,1,.12,.08,1,1,.3,.25,1,1,.15,.1,1,1,.12,.08,1,1,0])
X=np.stack([L,R],1)*g[:,None]; X=filt(X.T,'high',28).T; X/=np.percentile(np.abs(X),99.5); X=np.tanh(X*1.05)*.92
wavfile.write('sound.wav',SR,(X*32000).astype(np.int16)); w=int(.5*SR); print([round(20*np.log10(np.sqrt((X[i:i+w]**2).mean())+1e-6)) for i in range(0,N-w,w)])
