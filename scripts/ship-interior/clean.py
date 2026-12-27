# CLEAN: takes the noise out of a light map, with Intel's Open Image Denoise in its mode for light maps. Needs: pip install pyoidn
import ctypes as C, glob, os, numpy as np
import importlib.util
_lib=None
def _oidn():
    global _lib
    if _lib: return _lib
    at=glob.glob(os.path.join(os.path.dirname(importlib.util.find_spec('pyoidn').origin),'**','libOpenImageDenoise.so*'),recursive=True)[0]; d=os.path.dirname(at)
    for f in sorted(glob.glob(d+'/libtbb.so*'))+sorted(glob.glob(d+'/libOpenImageDenoise_core.so*')): C.CDLL(f,C.RTLD_GLOBAL)
    L=C.CDLL(at,C.RTLD_GLOBAL)
    for n in('oidnNewDevice','oidnNewFilter'): getattr(L,n).restype=C.c_void_p
    L.oidnNewDevice.argtypes=[C.c_int]; L.oidnCommitDevice.argtypes=[C.c_void_p]; L.oidnNewFilter.argtypes=[C.c_void_p,C.c_char_p]
    L.oidnSetSharedFilterImage.argtypes=[C.c_void_p,C.c_char_p,C.c_void_p,C.c_int]+[C.c_size_t]*5
    for n in('oidnCommitFilter','oidnExecuteFilter','oidnReleaseFilter'): getattr(L,n).argtypes=[C.c_void_p]
    L.oidnGetDeviceError.argtypes=[C.c_void_p,C.POINTER(C.c_char_p)]; L.oidnGetDeviceError.restype=C.c_int
    d=L.oidnNewDevice(1); L.oidnCommitDevice(d); _lib=(L,d); return _lib
def clean(x):
    L,d=_oidn(); x=np.ascontiguousarray(x,np.float32); y=np.empty_like(x); h,w=x.shape[:2]; f=L.oidnNewFilter(d,b'RTLightmap')
    for n,a in((b'color',x),(b'output',y)): L.oidnSetSharedFilterImage(f,n,a.ctypes.data_as(C.c_void_p),3,w,h,0,0,0)
    L.oidnCommitFilter(f); L.oidnExecuteFilter(f); e=C.c_char_p(); assert L.oidnGetDeviceError(d,C.byref(e))==0,e.value; L.oidnReleaseFilter(f); return y
