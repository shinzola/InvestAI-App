package br.com.investia.goals.infrastructure.jpa;

import br.com.investia.goals.domain.GoalContribution;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface GoalContributionJpaRepository extends JpaRepository<GoalContribution, UUID> {

    List<GoalContribution> findAllByGoalIdOrderByDateAsc(UUID goalId);

    /** Apaga os aportes de uma meta (usado ao zerar a meta). */
    void deleteAllByGoalId(UUID goalId);

    @Query(value = "SELECT COALESCE(SUM(c.amount), 0) FROM goal_contributions c WHERE c.goal_id = :goalId",
            nativeQuery = true)
    BigDecimal totalSavedByGoal(@Param("goalId") UUID goalId);

    @Query(value = "SELECT COALESCE(SUM(c.amount), 0) FROM goal_contributions c WHERE c.user_id = :userId",
            nativeQuery = true)
    BigDecimal totalSavedByUser(@Param("userId") UUID userId);

    /** Aportes por meta dentro de um período — usado para não reservar duas vezes. */
    @Query(value = """
            SELECT c.goal_id, COALESCE(SUM(c.amount), 0)
            FROM goal_contributions c
            WHERE c.user_id = :userId AND c.date BETWEEN :start AND :end
            GROUP BY c.goal_id
            """, nativeQuery = true)
    List<Object[]> contributedByGoalBetween(@Param("userId") UUID userId,
                                            @Param("start") LocalDate start,
                                            @Param("end") LocalDate end);
}
