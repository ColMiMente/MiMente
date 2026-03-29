# Deployment

## Production Deployment

### Standard Production (Docker)

```bash
# Build and start all services
docker-compose up -d --build

# View logs
docker-compose logs -f

# Restart specific service
docker-compose restart api-bun
```

### Environment Variables

For production, ensure these are set:

```env
PUBLIC_API_URL=/api
NODE_ENV=production
```

The frontend uses an internal proxy that routes `/api/*` to the API service.

## Server Requirements

### Minimum
- 2 GB RAM
- 2 CPU cores
- 10 GB storage

### Recommended
- 4 GB RAM (for Whisper model)
- 4 CPU cores
- 20 GB storage

## Cloudflare Tunnel

The tunnel is managed centrally from `mis-proyectos`. Ensure:
1. `TUNNEL_TOKEN` is set in `.env`
2. Using production mode (not dev)
3. `tunnel/config.yml` points to `http://web:4321`

## Health Checks

### API Health
```bash
curl http://localhost:3000/health
```

### Worker Health
```bash
curl http://localhost:8000/health
```

### Full System
Use the debug page at `/debug` on your deployed frontend.

## Troubleshooting

### Service won't start
```bash
# Check logs
docker-compose logs -f [service-name]

# Common issues:
# - Port already in use
# - Missing environment variables
# - Volume permissions
```

### Frontend can't reach API
- Verify `API_INTERNAL_URL` is set correctly
- Check that api-bun container is running
- Check network connectivity between containers
