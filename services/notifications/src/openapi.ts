// Kept empty on purpose: Nginx replaces "servers": [] with the /api/notifications prefix.
export const openApiDocument = {
  openapi: '3.0.3',
  info: {
    title: 'notifications',
    version: '0.1.0',
  },
  servers: [],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  paths: {},
};
