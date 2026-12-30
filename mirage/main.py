import asyncio,base64,ctypes,hashlib,io,json,os,threading,urllib.request,zipfile
LOCK=threading.Lock(); LIB=None
ENGINE='https://huggingface.co/Cactus-Compute/cactus/resolve/7a7cdaecce37d83bea9060a1b8be81daba02c00c/releases/4.2.2/python/cactus_runtime-4.2.2-py3-none-manylinux2014_aarch64.whl'
MODEL='https://huggingface.co/Cactus-Compute/mirage/resolve/76c1e9e53381aca8fc3843c636216c96ff220122/mirage.cact'
def get(url,digest,limit):
 with urllib.request.urlopen(url,timeout=90) as f:
  b=f.read(limit+1)
 if len(b)>limit or hashlib.sha256(b).hexdigest()!=digest:raise RuntimeError('asset integrity verification failed')
 return b
def load():
 global LIB
 if LIB:return LIB
 model=get(MODEL,'4249a0f7515272ff76b9414bec17d7e7daf84b15b66c7fb4f17fce1e66f9f237',30000000)
 lib=ctypes.CDLL(os.path.join(os.path.dirname(__file__),'libcactus.so'));lib.cactus_load.argtypes=[ctypes.c_char_p,ctypes.c_uint64];lib.cactus_load.restype=ctypes.c_int
 lib.cactus_last_error.restype=ctypes.c_char_p
 lib.cactus_describe.argtypes=[ctypes.c_char_p,ctypes.c_int,ctypes.c_int,ctypes.c_char_p,ctypes.c_char_p,ctypes.c_char_p,ctypes.c_char_p,ctypes.c_int];lib.cactus_describe.restype=ctypes.c_int
 if lib.cactus_load(model,len(model))<0:raise RuntimeError(lib.cactus_last_error().decode())
 LIB=lib;return lib
def describe(d):
 with LOCK:
  w=int(d['width']);h=int(d['height']);image=base64.b64decode(d['rgb_base64'],validate=True)
  if w<1 or h<1 or w*h>1000000 or len(image)!=w*h*3:raise ValueError('expected RGB bytes matching width and height')
  lib=load();out=ctypes.create_string_buffer(4*1024*1024)
  if lib.cactus_describe(image,w,h,b'{}',None,None,out,len(out))<0:raise RuntimeError(lib.cactus_last_error().decode())
  return json.loads(out.value)
async def app(scope,receive,send):
 if scope['type']=='lifespan':
  while True:
   e=await receive()
   if e['type']=='lifespan.startup':await send({'type':'lifespan.startup.complete'})
   if e['type']=='lifespan.shutdown':await send({'type':'lifespan.shutdown.complete'});return
 if scope['type']!='http':return
 code=200
 try:
  if scope['path']=='/' and scope['method']=='GET':out={'service':'Mirage','model_loaded':LIB is not None}
  elif scope['path']=='/describe' and scope['method']=='POST':
   body=b''
   while True:
    e=await receive();body+=e.get('body',b'')
    if len(body)>4500000:raise ValueError('request too large')
    if not e.get('more_body',False):break
   out=await asyncio.to_thread(describe,json.loads(body))
  else:code=404;out={'error':'not found'}
 except Exception as e:code=503;out={'error':str(e)[:300]}
 data=json.dumps(out).encode();await send({'type':'http.response.start','status':code,'headers':[(b'content-type',b'application/json')]});await send({'type':'http.response.body','body':data})
