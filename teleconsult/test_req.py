import urllib.request, json, re
url='http://127.0.0.1:8000/api/auth/register/'
payload={
    'email': f'john.pro{__import__("time").time()}@example.com',
    'password': '123',
    'password_confirm': '123',
    'prenom': 'John',
    'nom': 'Doe',
    'telephone': '12345678',
    'role': 'PROFESSIONNEL',
    'type_professionnel': 'MEDECIN',
    'specialite': 'Médecine générale',
    'tarif_consultation': 0,
    'centre_sante_id': ''
}
data=json.dumps(payload).encode('utf-8')
req = urllib.request.Request(url, data=data, headers={'Content-Type': 'application/json'})
try:
    with urllib.request.urlopen(req) as resp:
        print('status', resp.status)
        print('content', resp.read().decode())
except urllib.error.HTTPError as e:
    html = e.read().decode()
    m = re.search(r'<pre class="exception_value">(.*?)</pre>', html, re.DOTALL)
    if m:
        print('Error:', m.group(1))
    else:
        print('Error not found in HTML. Snippet:', html[:1000])
