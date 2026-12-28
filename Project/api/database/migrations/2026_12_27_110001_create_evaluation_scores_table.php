<?php

// 01.09 баллы и комментарии членов жюри по критериям для конкретных заявок

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('evaluation_scores', function (Blueprint $table) {
            $table->id();
            $table->foreignId('application_id')->constrained('applications')->cascadeOnDelete();
            $table->foreignId('criterion_id')->constrained('evaluation_criteria')->cascadeOnDelete();
            $table->foreignId('jury_user_id')->constrained('users')->cascadeOnDelete();
            $table->decimal('score', 8, 2);
            $table->text('comment')->nullable();
            $table->timestamps();

            // 01.09 один судья хранит одну оценку по критерию для конкретной заявки
            $table->unique(
                ['application_id', 'criterion_id', 'jury_user_id'],
                'eval_scores_app_criterion_jury_unique',
            );
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('evaluation_scores');
    }
};
