# Auth Testing Playbook (Photographer Invoice Manager)

## MongoDB Verification
```
mongosh
use test_database
db.users.find({}).pretty()
db.studios.find({}).pretty()
```
Verify: bcrypt hash starts with `$2b$`, unique index on users.email.

## API Testing
```
# Register (creates a studio + owner user)
curl -X POST $REACT_APP_BACKEND_URL/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"studio_name":"Sri Studios","owner_name":"Ravi","email":"ravi@sristudios.in","password":"password123"}'

# Login
TOKEN=$(curl -s -X POST $REACT_APP_BACKEND_URL/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"ravi@sristudios.in","password":"password123"}' | python3 -c "import sys,json;print(json.load(sys.stdin)['token'])")

# Me
curl $REACT_APP_BACKEND_URL/api/auth/me -H "Authorization: Bearer $TOKEN"
```

## Tenant Isolation
Register two studios A and B. Create a customer under A. Ensure B cannot access it.
