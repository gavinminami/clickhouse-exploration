# clickhouse-exploration

A notebook of scripts and instructions for setting up and testing [ClickHouse](https://clickhouse.com/).

## Links

- [ClickHouse GitHub Repository](https://github.com/ClickHouse/ClickHouse)
- [ClickHouse Docker Image (Docker Hub)](https://hub.docker.com/r/clickhouse/clickhouse-server/)
- [ClickHouse Documentation](https://clickhouse.com/docs)

## Running ClickHouse Locally with Docker

Start a ClickHouse server with an admin password and the built-in Play UI:

```bash
docker run -d \
  --name clickhouse-server \
  -p 8123:8123 \
  -p 9000:9000 \
  -e CLICKHOUSE_PASSWORD=changeme \
  -e CLICKHOUSE_DEFAULT_ACCESS_MANAGEMENT=1 \
  --ulimit nofile=262144:262144 \
  -v clickhouse_data:/var/lib/clickhouse \
  -v clickhouse_logs:/var/log/clickhouse-server \
  clickhouse/clickhouse-server:latest
```

| Flag / Variable | Purpose |
|---|---|
| `-p 8123:8123` | HTTP interface (queries, REST API, Play UI) |
| `-p 9000:9000` | Native TCP interface (used by `clickhouse-client`) |
| `CLICKHOUSE_PASSWORD` | Sets the password for the `default` user |
| `CLICKHOUSE_DEFAULT_ACCESS_MANAGEMENT=1` | Enables SQL-driven access management |
| `--ulimit nofile=262144:262144` | Ensures ClickHouse can open enough file descriptors |
| `-v clickhouse_data:...` | Persists data across container restarts |
| `-v clickhouse_logs:...` | Persists logs across container restarts |

### Accessing ClickHouse

- **Play UI** (built-in web query editor): http://localhost:8123/play
- **HTTP interface**: http://localhost:8123
- **Native client**:
  ```bash
  docker exec -it clickhouse-server clickhouse-client --password changeme
  ```

### Stopping and Removing the Container

```bash
docker stop clickhouse-server
docker rm clickhouse-server
```
