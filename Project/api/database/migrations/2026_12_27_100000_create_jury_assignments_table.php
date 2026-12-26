<?php

// 01.08 активные назначения членов жюри на номинации, этапы отбора или отдельные заявки

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('jury_assignments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->constrained('events')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('target_type', 20);
            $table->unsignedBigInteger('target_id');
            $table->string('target_label');
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            // 01.08 одно и то же назначение нельзя создать дважды
            $table->unique(['event_id', 'user_id', 'target_type', 'target_id']);
            $table->index(['event_id', 'user_id']);
            $table->index(['event_id', 'target_type', 'target_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('jury_assignments');
    }
};
