import unittest, sys
from mapper import walk, public_address, PageParser, firecrawl_page, ai, save_export
from pathlib import Path
import tempfile
from unittest.mock import patch
class Tests(unittest.TestCase):
 def test_save_export_no_overwrite(self):
  with tempfile.TemporaryDirectory() as t:
   folder=Path(t)
   first=save_export({"name":"approved-redirects.csv","content":"example"},folder)
   second=save_export({"name":"approved-redirects.csv","content":"second"},folder)
   self.assertEqual(Path(first["path"]).read_text(),"example")
   self.assertEqual(Path(second["path"]).name,"approved-redirects (1).csv")
   self.assertEqual(Path(second["path"]).read_text(),"second")
   for name in ("../approved-redirects.csv","bogus.conf","/tmp/redirect-review.csv"):
    with self.assertRaises(ValueError):save_export({"name":name,"content":"x"},folder)
   # Never follow an existing destination symlink.
   (folder/"nginx-redirects.conf").symlink_to(first["path"])
   result=save_export({"name":"nginx-redirects.conf","content":"rules"},folder)
   self.assertEqual(Path(result["path"]).name,"nginx-redirects (1).conf")
   self.assertEqual(Path(first["path"]).read_text(),"example")
 def test_hops(self):
  def f(u,b):
   return {"https://example.com/a":(301,"/b",b""),"https://example.com/b":(302,"https://example.com/c",b""),"https://example.com/c":(200,None,b"ok")}[u]
  r,b=walk("https://example.com/a",True,f)
  self.assertEqual([h["status"] for h in r["hops"]],[301,302,200]); self.assertEqual(r["finalUrl"],"https://example.com/c"); self.assertEqual(b,b"ok")
 def test_loop(self):
  r,_=walk("https://example.com/a",False,lambda u,b:(301,"/a",b"")); self.assertTrue(r["loop"])
 def test_missing_location(self):
  r,_=walk("https://example.com/a",False,lambda u,b:(301,None,b""));self.assertIn("error",r)
 def test_error(self):
  r,_=walk("https://example.com/a",False,lambda u,b:(404,None,b""));self.assertEqual(r["finalStatus"],404)
 def test_private(self):
  with self.assertRaises(ValueError):public_address("127.0.0.1",80)
 def test_page_parser(self):
  h=PageParser();h.feed('<html><head><title>Title</title><meta name="description" content="Desc"><link rel="canonical" href="/canonical"></head><body><nav>Navigation</nav><h1>Main heading</h1><p>Content</p><a href="/other">Other</a></body></html>')
  r=h.result("https://example.com/page")
  self.assertEqual(r["title"],"Title");self.assertEqual(r["h1"],"Main heading");self.assertEqual(r["canonical"],"https://example.com/canonical")
  self.assertIn("Content",r["excerpt"]);self.assertNotIn("Navigation",r["excerpt"]);self.assertIn("https://example.com/other",r["links"])
 def test_firecrawl_response(self):
  with patch("mapper.public_address",return_value="1.1.1.1"),patch("mapper.provider_post",return_value={"success":True,"data":{"html":"<h1>Rendered</h1>","markdown":"Rendered text","links":["https://example.com/link"],"metadata":{"title":"Page","statusCode":200,"sourceURL":"https://example.com/"}}}) as post:
   r=firecrawl_page("https://example.com/","test")
   self.assertEqual(r["title"],"Page");self.assertEqual(r["h1"],"Rendered");self.assertEqual(r["reportedStatus"],200)
   self.assertEqual(post.call_args.args[0],"https://api.firecrawl.dev/v2/scrape")
 def test_ai_catalog(self):
  with patch("mapper.provider_post",return_value={"choices":[{"message":{"content":'{"matches":[{"id":1,"candidate":2,"decision":"equivalent"}]}'}}]}) as post:
   r=ai({"provider":"openrouter","key":"test","model":"test","batch":[{"id":1,"source":"https://a.example/old"}],"catalog":[{"id":2,"url":"https://b.example/new"}]})
   self.assertEqual(r["matches"][0]["candidate"],2)
   self.assertIn("catalog",post.call_args.args[1]["messages"][1]["content"])
if __name__=="__main__":unittest.main()
