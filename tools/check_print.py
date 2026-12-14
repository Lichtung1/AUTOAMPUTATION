"""Optional Linux surfaceless GLES check of the exact screen-print fragment."""
import ctypes as c
from pathlib import Path

egl=c.CDLL('libEGL.so.1')
gl=c.CDLL('libGLESv2.so.2')
ptr=c.c_void_p
def handles(name,*args):
    fn=getattr(egl,'egl'+name)
    fn.restype=ptr
    result=fn(*args)
    assert result,name
    return ptr(result)
def ints(*values):
    return (c.c_int*len(values))(*values)

display=handles('GetPlatformDisplay',0x31DD,None,None)
assert egl.eglInitialize(display,None,None)
config=ptr()
count=c.c_int()
assert egl.eglChooseConfig(display,ints(0x3033,1,0x3040,4,0x3024,8,0x3023,8,0x3022,8,0x3038),
                           c.byref(config),1,c.byref(count)) and count.value
surface=handles('CreatePbufferSurface',display,config,ints(0x3057,4,0x3056,4,0x3038))
ctx=handles('CreateContext',display,config,None,ints(0x3098,2,0x3038))
assert egl.eglMakeCurrent(display,surface,surface,ctx)

program=gl.glCreateProgram()
fragment=Path('js/settings.js').read_text().split('`')[1]
vertex='attribute vec2 pos;varying vec2 vUV;void main(){vUV=pos*.5+.5;gl_Position=vec4(pos,0.,1.);}'
for kind,source in [(0x8B31,vertex),(0x8B30,fragment)]:
    shader=gl.glCreateShader(kind)
    gl.glShaderSource(shader,1,c.byref(c.c_char_p(source.encode())),None)
    gl.glCompileShader(shader)
    good=c.c_int()
    gl.glGetShaderiv(shader,0x8B81,c.byref(good))
    if not good.value:
        log=c.create_string_buffer(4096)
        gl.glGetShaderInfoLog(shader,len(log),None,log)
        raise ValueError(log.value)
    gl.glAttachShader(program,shader)
gl.glLinkProgram(program)
gl.glGetProgramiv(program,0x8B82,c.byref(good))
assert good.value
gl.glUseProgram(program)
pos=gl.glGetAttribLocation(program,b'pos')
gl.glEnableVertexAttribArray(pos)
points=(c.c_float*6)(-1,-1,3,-1,-1,3)
gl.glVertexAttribPointer(pos,2,0x1406,0,0,points)
tex=c.c_uint()
gl.glGenTextures(1,c.byref(tex))
gl.glBindTexture(0x0DE1,tex.value)
gl.glTexParameteri(0x0DE1,0x2801,0x2600)
# Validate all 16 positions, including threshold crossings. Reading back
# just the number of grey levels would not detect a reversed Bayer pattern.
ranks=(0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5)
for bits,amount in [(0,0),(5,1),(5,.3),(5,.5),(4,1)]:
    steps=2**bits-1
    gl.glUniform1f(gl.glGetUniformLocation(program,b'levels'),c.c_float(steps))
    gl.glUniform1f(gl.glGetUniformLocation(program,b'amount'),c.c_float(amount))
    for grey in range(256):
        gl.glTexImage2D(0x0DE1,0,0x1908,1,1,0,0x1908,0x1401,bytes([grey]*3+[255]))
        gl.glDrawArrays(4,0,3)
        result=(c.c_ubyte*64)()
        gl.glReadPixels(0,0,4,4,0x1908,0x1401,result)
        assert gl.glGetError()==0
        for rank,value in zip(ranks,result[::4]):
            f=grey*steps/255+.5+(rank/16-.5)*amount
            expected=round(max(0,min(steps,int(f)))*255/steps) if steps else grey
            assert abs(expected-value)<=1,(bits,grey,rank,expected,value)
    print('Ordered quantization passed',bits,'bits, strength',amount)
gl.glTexImage2D(0x0DE1,0,0x1908,1,1,0,0x1908,0x1401,bytes([0,0,0,255]))
for n in range(17):
    gl.glUniform1f(gl.glGetUniformLocation(program,b'wash'),c.c_float(n/16))
    gl.glDrawArrays(4,0,3)
    gl.glReadPixels(0,0,4,4,0x1908,0x1401,result)
    assert list(result[::4])==[255 if rank<n else 0 for rank in ranks]
print("All 17 archive wash stages passed")
egl.eglTerminate(display)
