FROM golang:1.27-alpine AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY *.go ./
RUN CGO_ENABLED=0 go build -o /simulator .

FROM scratch
COPY --from=build /simulator /simulator
COPY config.json /config.json
USER 65534
ENTRYPOINT ["/simulator"]
