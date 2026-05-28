package com.kindergarten.gateway.config;

import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

import java.util.concurrent.Executor;
import java.util.concurrent.RejectedExecutionHandler;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

/**
 * 硬件网关异步执行线程池配置
 * 修复问题：java.util.concurrent.RejectedExecutionException: Task rejected
 * 
 * 问题根因分析：
 * 1. 放学高峰期（约30分钟）集中刷脸，QPS 突增 10-20 倍
 * 2. 原线程池核心线程数太小，队列容量不足
 * 3. 拒绝策略直接抛出异常，导致刷脸记录丢失
 */
@Slf4j
@Configuration
@EnableAsync
public class ThreadPoolConfig {

    /**
     * 人脸识别处理线程池 - 用于高并发场景
     */
    @Bean("faceRecognitionExecutor")
    public ThreadPoolTaskExecutor faceRecognitionExecutor() {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        
        int cpuCores = Runtime.getRuntime().availableProcessors();
        
        executor.setCorePoolSize(cpuCores * 2);
        executor.setMaxPoolSize(cpuCores * 4);
        executor.setQueueCapacity(1000);
        executor.setKeepAliveSeconds(60);
        executor.setThreadNamePrefix("face-recognition-");
        executor.setWaitForTasksToCompleteOnShutdown(true);
        executor.setAwaitTerminationSeconds(120);
        executor.setRejectedExecutionHandler(callerRunsPolicyWithLogging());
        
        executor.initialize();
        log.info("人脸识别线程池初始化完成: core={}, max={}, queue={}", 
                executor.getCorePoolSize(), 
                executor.getMaxPoolSize(),
                executor.getQueueCapacity());
        
        return executor;
    }

    /**
     * 考勤记录推送线程池 - 用于向园长端推送实时状态
     */
    @Bean("attendancePushExecutor")
    public ThreadPoolTaskExecutor attendancePushExecutor() {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        
        executor.setCorePoolSize(4);
        executor.setMaxPoolSize(8);
        executor.setQueueCapacity(500);
        executor.setKeepAliveSeconds(30);
        executor.setThreadNamePrefix("attendance-push-");
        executor.setWaitForTasksToCompleteOnShutdown(true);
        executor.setAwaitTerminationSeconds(60);
        executor.setRejectedExecutionHandler(new CallerRunsWithThrottlingPolicy());
        
        executor.initialize();
        log.info("考勤推送线程池初始化完成");
        
        return executor;
    }

    /**
     * 自定义拒绝策略：调用者运行 + 降级处理 + 日志记录
     */
    private RejectedExecutionHandler callerRunsPolicyWithLogging() {
        return (r, executor) -> {
            if (!executor.isShutdown()) {
                log.warn("线程池已满，使用调用者线程执行: active={}, queueSize={}, completed={}",
                        executor.getActiveCount(),
                        executor.getQueue().size(),
                        executor.getCompletedTaskCount());
                
                try {
                    r.run();
                } catch (Exception e) {
                    log.error("调用者执行任务失败", e);
                }
            }
        };
    }

    /**
     * 带节流控制的拒绝策略
     */
    static class CallerRunsWithThrottlingPolicy implements RejectedExecutionHandler {
        private static final long THROTTLE_DELAY_MS = 100;
        
        @Override
        public void rejectedExecution(Runnable r, ThreadPoolExecutor executor) {
            if (!executor.isShutdown()) {
                log.warn("考勤推送线程池繁忙，进行节流控制");
                try {
                    TimeUnit.MILLISECONDS.sleep(THROTTLE_DELAY_MS);
                    r.run();
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                } catch (Exception e) {
                    log.error("执行推送任务失败", e);
                }
            }
        }
    }
}
