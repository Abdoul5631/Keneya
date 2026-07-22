import urllib.request, json  
url='http://127.0.0.1:8000/api/auth/login/'  
payload={'email':'responsable@example.com', 'password':'password'}  
data=json.dumps(payload).encode('utf-8')  
req = urllib.request.Request(url, data=data, headers={'Content-Type': 'application/json'})  
try:  
    with urllib.request.urlopen(req) as resp:  
        print(resp.read().decode())  
except Exception as e:  
    print(e)  
