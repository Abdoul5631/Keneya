import urllib.request, json  
url='http://127.0.0.1:8000/api/auth/register/'  
payload={'nom':'Doe','prenom':'John','email':f'john.pro{__import__(\" "time\).time()}@example.com','telephone':'12345678','role':'PROFESSIONNEL','password':'Secret123!','password_confirm':'Secret123!','centre_sante_id':1,'type_professionnel':'MEDECIN','specialite':'G‚n‚raliste','tarif_consultation':10000}  
data=json.dumps(payload).encode('utf-8')  
req = urllib.request.Request(url, data=data, headers={'Content-Type': 'application/json'})  
try:  
    with urllib.request.urlopen(req) as resp:  
        print('status', resp.status)  
        print('content', resp.read().decode())  
except urllib.error.HTTPError as e:  
    print('Error:', e.read().decode())  
