from pathlib import Path
import urllib.request, shutil
from PIL import Image
root=Path(__file__).resolve().parents[1]
out=root/'backend/src/main/resources/post-photos';out.mkdir(parents=True,exist_ok=True)
photos={
 'book':'https://booksdelivery.com/image/cache/catalog/books/srikrishna/2024/sri-krishna--data-structures-550x550h.JPG',
 'keyboard':'https://images.unsplash.com/photo-1561112078-7d24e04c3407?fm=jpg&w=1000&q=85',
 'earbuds':'https://images.unsplash.com/photo-1733556046403-2d090cf359a3?fm=jpg&w=1000&q=85',
 'wallet':'https://images.unsplash.com/photo-1612023395494-1c4050b68647?fm=jpg&w=1000&q=85',
 'umbrella':'https://images.unsplash.com/photo-1604560353366-28e44ad06afe?fm=jpg&w=1000&q=85'}
for name,url in photos.items():
 target=out/(name+'.jpg')
 if not target.exists():
  request=urllib.request.Request(url,headers={'User-Agent':'Mozilla/5.0'})
  with urllib.request.urlopen(request,timeout=40) as response:target.write_bytes(response.read())
 with Image.open(target) as img:img.verify()
 print(name,target.stat().st_size)
if not (out/'backpack.jpg').exists():
 source=root.parent/'images (1).jpg'
 if not source.exists():raise FileNotFoundError('backpack.jpg is bundled with the repository; restore it from Git if missing.')
 shutil.copyfile(source,out/'backpack.jpg')
