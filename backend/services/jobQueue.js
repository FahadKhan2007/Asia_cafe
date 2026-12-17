/**
 * Lightweight in-process async background job queue with retry & telemetry history.
 */
class BackgroundJobQueue {
  constructor() {
    this.jobs = [];
    this.maxHistory = 100;
  }

  enqueue(type, payload, handler) {
    const job = {
      id: `job_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      type,
      status: 'queued',
      attempts: 0,
      createdAt: new Date().toISOString(),
      completedAt: null,
      error: null
    };

    this.jobs.unshift(job);
    if (this.jobs.length > this.maxHistory) this.jobs.pop();

    const run = async () => {
      job.status = 'running';
      job.attempts += 1;
      try {
        await handler(payload);
        job.status = 'completed';
        job.completedAt = new Date().toISOString();
      } catch (err) {
        if (job.attempts < 2) {
          setTimeout(run, 100);
        } else {
          job.status = 'failed';
          job.error = err?.message || 'Job failed';
        }
      }
    };

    setImmediate(run);
    return job;
  }

  getSummary() {
    return {
      totalTracked: this.jobs.length,
      queued: this.jobs.filter((j) => j.status === 'queued').length,
      running: this.jobs.filter((j) => j.status === 'running').length,
      completed: this.jobs.filter((j) => j.status === 'completed').length,
      failed: this.jobs.filter((j) => j.status === 'failed').length
    };
  }
}

module.exports = new BackgroundJobQueue();
