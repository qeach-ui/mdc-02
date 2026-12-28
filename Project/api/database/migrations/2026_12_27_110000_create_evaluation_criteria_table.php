<?php

// 01.09 критерии оценивания для номинации или этапа отбора с максимальным баллом и весом в шкале 100

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('evaluation_criteria', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->constrained('events')->cascadeOnDelete();
            $table->string('target_type', 20);
            $table->unsignedBigInteger('target_id');
            $table->string('title');
            $table->text('description');
            $table->decimal('max_score', 8, 2);
            $table->decimal('weight', 8, 2);
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();

            // 01.09 критерии ищутся по области мероприятия: номинации или этапу
            $table->index(['event_id', 'target_type', 'target_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('evaluation_criteria');
    }
};
