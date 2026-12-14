export function createHealthController({ nodeEnv }) {
  return {
    getHealth(_req, res) {
      res.status(200).json({
        success: true,
        data: {
          status: 'ok',
          service: 'nexora-api',
          environment: nodeEnv,
          uptime: Math.round(process.uptime()),
          timestamp: new Date().toISOString(),
        },
      });
    },
  };
}
