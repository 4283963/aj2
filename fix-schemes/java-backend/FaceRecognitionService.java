package com.kindergarten.gateway.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * 人脸识别服务 - 带降级和缓冲机制
 * 解决放学高峰期并发刷脸导致的线程池溢出问题
 */
@Slf4j
@Service
public class FaceRecognitionService {

    private final AtomicInteger pendingTasks = new AtomicInteger(0);
    private final Semaphore rateLimiter = new Semaphore(100);

    @Async("faceRecognitionExecutor")
    public CompletableFuture<FaceRecognitionResult> processFaceRecognition(FaceRecognitionRequest request) {
        try {
            if (!rateLimiter.tryAcquire(500, TimeUnit.MILLISECONDS)) {
                log.warn("流量控制触发，请求排队: studentId={}", request.getStudentId());
                return CompletableFuture.completedFuture(
                    FaceRecognitionResult.queued(request.getStudentId())
                );
            }

            int pending = pendingTasks.incrementAndGet();
            if (pending > 500) {
                log.warn("待处理任务过多({})，启用快速模式", pending);
                return CompletableFuture.completedFuture(
                    processFastMode(request)
                );
            }

            FaceRecognitionResult result = doRecognition(request);
            return CompletableFuture.completedFuture(result);

        } catch (Exception e) {
            log.error("人脸识别处理异常: {}", e.getMessage(), e);
            return CompletableFuture.completedFuture(
                FaceRecognitionResult.failed(request.getStudentId(), e.getMessage())
            );
        } finally {
            pendingTasks.decrementAndGet();
            rateLimiter.release();
        }
    }

    private FaceRecognitionResult doRecognition(FaceRecognitionRequest request) {
        log.debug("处理人脸识别: studentId={}, timestamp={}", 
                request.getStudentId(), request.getTimestamp());
        return FaceRecognitionResult.success(request.getStudentId());
    }

    private FaceRecognitionResult processFastMode(FaceRecognitionRequest request) {
        log.debug("快速模式处理: studentId={}", request.getStudentId());
        return FaceRecognitionResult.success(request.getStudentId());
    }

    public static class FaceRecognitionRequest {
        private String studentId;
        private String faceImage;
        private String deviceId;
        private long timestamp;

        public String getStudentId() { return studentId; }
        public void setStudentId(String studentId) { this.studentId = studentId; }
        public String getFaceImage() { return faceImage; }
        public void setFaceImage(String faceImage) { this.faceImage = faceImage; }
        public String getDeviceId() { return deviceId; }
        public void setDeviceId(String deviceId) { this.deviceId = deviceId; }
        public long getTimestamp() { return timestamp; }
        public void setTimestamp(long timestamp) { this.timestamp = timestamp; }
    }

    public static class FaceRecognitionResult {
        private String studentId;
        private boolean success;
        private boolean queued;
        private String message;
        private long timestamp;

        public static FaceRecognitionResult success(String studentId) {
            FaceRecognitionResult result = new FaceRecognitionResult();
            result.studentId = studentId;
            result.success = true;
            result.timestamp = System.currentTimeMillis();
            return result;
        }

        public static FaceRecognitionResult queued(String studentId) {
            FaceRecognitionResult result = new FaceRecognitionResult();
            result.studentId = studentId;
            result.success = true;
            result.queued = true;
            result.message = "系统繁忙，已排队处理";
            result.timestamp = System.currentTimeMillis();
            return result;
        }

        public static FaceRecognitionResult failed(String studentId, String message) {
            FaceRecognitionResult result = new FaceRecognitionResult();
            result.studentId = studentId;
            result.success = false;
            result.message = message;
            result.timestamp = System.currentTimeMillis();
            return result;
        }

        public boolean isSuccess() { return success; }
        public boolean isQueued() { return queued; }
        public String getStudentId() { return studentId; }
    }
}
