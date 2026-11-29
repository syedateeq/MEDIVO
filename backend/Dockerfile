# ---- Stage 1: Build Spring Boot JAR with Maven & Java 17 ----
FROM maven:3.9.9-eclipse-temurin-17 AS build

WORKDIR /app

# Copy pom.xml first and pre-fetch dependencies for better layer caching
COPY pom.xml .
RUN mvn dependency:go-offline -B

# Copy source and build the executable JAR
COPY src ./src
RUN mvn clean package -DskipTests -B

# ---- Stage 2: Lightweight Java 17 Runtime ----
FROM eclipse-temurin:17-jre-alpine

WORKDIR /app

# Run as a non-root user for security
RUN addgroup -S medivo && adduser -S medivo -G medivo

COPY --from=build /app/target/*.jar app.jar
RUN chown medivo:medivo app.jar

USER medivo

# Render dynamically assigns PORT; defaults to 8080 locally
EXPOSE 8080

ENTRYPOINT ["sh", "-c", "java -XX:+UseContainerSupport -XX:MaxRAMPercentage=75.0 -Dserver.port=${PORT:-8080} -jar /app/app.jar"]
